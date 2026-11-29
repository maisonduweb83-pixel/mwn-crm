import { getSupabaseClient, isSupabaseConfigured } from './supabase';

export type AuthRole = 'admin' | 'commercial';

export interface AuthUser {
  id: string;
  email: string;
  role: AuthRole;
  prenom: string;
  nom: string;
  /** Alias compat: companyId/societeId */
  societeId?: string;
  companyId?: string;
  membershipRole?: string;
  isPlatformAdmin?: boolean;
}

const LS_AUTH = 'mdwn.energy.auth.v1';

interface LocalAccount {
  email: string;
  password: string;
  role: AuthRole;
  prenom: string;
  nom: string;
}

export const IS_PROD = import.meta.env.PROD;
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true' && !IS_PROD;
export const LOCAL_AUTH_ENABLED = !IS_PROD && DEMO_MODE;
export const SUPABASE_AUTH_REQUIRED = IS_PROD && !isSupabaseConfigured;

// Comptes de démo locaux: uniquement en dev explicite (VITE_DEMO_MODE=true), jamais en production.
const DEMO_ACCOUNTS: LocalAccount[] = DEMO_MODE
  ? [
      { email: 'admin@maisonduweb.fr', password: 'admin123', role: 'admin', prenom: 'Direction', nom: 'Maison du Web Numérique' },
      { email: 'commercial@maisonduweb.fr', password: 'commercial123', role: 'commercial', prenom: 'Antoine', nom: 'Dupont' },
    ]
  : [];

function loadLocalAccounts(): LocalAccount[] {
  if (!DEMO_MODE) return [];
  try {
    const raw = localStorage.getItem(LS_AUTH + '.accounts');
    if (raw) {
      const parsed = JSON.parse(raw) as LocalAccount[];
      // Ne jamais autoriser un compte local admin en production-like flow; en DEMO_MODE uniquement.
      return parsed.filter((a) => a.role === 'commercial' || a.role === 'admin');
    }
  } catch {
    // ignore
  }
  return [...DEMO_ACCOUNTS];
}

function saveLocalAccounts(accounts: LocalAccount[]): void {
  localStorage.setItem(LS_AUTH + '.accounts', JSON.stringify(accounts));
}

function loadLocalSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(LS_AUTH + '.session');
    if (raw) return JSON.parse(raw) as AuthUser;
  } catch {
    // ignore
  }
  return null;
}

function saveLocalSession(user: AuthUser | null): void {
  if (user) localStorage.setItem(LS_AUTH + '.session', JSON.stringify(user));
  else localStorage.removeItem(LS_AUTH + '.session');
}

export function getLocalSession(): AuthUser | null {
  return loadLocalSession();
}

export function signInLocal(email: string, password: string): AuthUser | null {
  if (!DEMO_MODE) return null;
  const accounts = loadLocalAccounts();
  const acc = accounts.find((a) => a.email.toLowerCase() === email.toLowerCase() && a.password === password);
  if (!acc) return null;
  const user: AuthUser = { id: acc.email, email: acc.email, role: acc.role, prenom: acc.prenom, nom: acc.nom };
  saveLocalSession(user);
  return user;
}

export function signUpLocal(email: string, password: string, prenom: string, nom: string): AuthUser {
  if (!DEMO_MODE) {
    throw new Error('Inscription locale désactivée. Configurez Supabase Auth.');
  }
  const accounts = loadLocalAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
    throw new Error('Ce compte existe déjà.');
  }
  // Jamais d’auto-attribution admin via inscription locale.
  const acc: LocalAccount = { email, password, role: 'commercial', prenom, nom };
  accounts.push(acc);
  saveLocalAccounts(accounts);
  const user: AuthUser = { id: email, email, role: 'commercial', prenom, nom };
  saveLocalSession(user);
  return user;
}

export function signOutLocal(): void {
  saveLocalSession(null);
}

function roleFromMembership(role?: string | null): AuthRole {
  const r = (role ?? '').toLowerCase();
  return r === 'owner' || r === 'admin' ? 'admin' : 'commercial';
}

// Supabase helpers - aligné au schéma réel (profiles + memberships + companies)
async function fetchProfile(userId: string, email?: string | null, jwt?: any): Promise<Partial<AuthUser>> {
  const sb = getSupabaseClient();
  if (!sb) return {};
  const appMeta = jwt?.app_metadata ?? {};
  const isPlatformAdmin = appMeta.platform_admin === true || appMeta.platform_admin === 'true';
  try {
    const { data: profile } = await sb.from('profiles').select('id, display_name, avatar_url').eq('id', userId).maybeSingle();
    const { data: membership } = await sb
      .from('memberships')
      .select('company_id, role, is_active')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    const displayName = (profile?.display_name as string | undefined) ?? '';
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    const prenom = parts[0] ?? '';
    const nom = parts.slice(1).join(' ') || (isPlatformAdmin ? 'MWN' : '');
    const companyId = (membership?.company_id as string | undefined) ?? undefined;
    const membershipRole = (membership?.role as string | undefined) ?? undefined;
    const role = isPlatformAdmin ? 'admin' : roleFromMembership(membershipRole);

    // Bootstrap display name if missing (update only; insert peut être bloqué par RLS)
    if (!displayName && email) {
      const fallback = email.split('@')[0] ?? 'Utilisateur';
      try {
        await sb.from('profiles').update({ display_name: fallback, updated_at: new Date().toISOString() }).eq('id', userId);
      } catch { /* ignore */ }
    }

    return {
      role,
      prenom: prenom || (email ? email.split('@')[0] : ''),
      nom,
      societeId: companyId,
      companyId,
      membershipRole,
      isPlatformAdmin,
    };
  } catch {
    return { isPlatformAdmin };
  }
}

export async function signInSupabase(email: string, password: string): Promise<AuthUser> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase non configuré.');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(error?.message ?? 'Connexion impossible.');
  const profile = await fetchProfile(data.user.id, data.user.email, data.session);
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: data.user.id,
    email: data.user.email ?? email,
    role: profile.role ?? ((meta.role as AuthRole) ?? 'commercial'),
    prenom: profile.prenom || (meta.prenom as string) || '',
    nom: profile.nom || (meta.nom as string) || '',
    societeId: profile.societeId,
    companyId: profile.companyId,
    membershipRole: profile.membershipRole,
    isPlatformAdmin: profile.isPlatformAdmin,
  };
}

export async function signUpSupabase(email: string, password: string, prenom: string, nom: string, role: AuthRole = 'commercial'): Promise<AuthUser> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase non configuré.');
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { prenom, nom, role } } });
  if (error || !data.user) throw new Error(error?.message ?? "Inscription impossible.");
  return {
    id: data.user.id,
    email: data.user.email ?? email,
    role,
    prenom,
    nom,
  };
}

export async function signInWithGoogleSupabase(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('Supabase non configuré. Configurez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY pour activer la connexion Google.');
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      scopes: 'openid email profile',
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw new Error(error.message || 'Connexion Google impossible.');
}

export async function signOutSupabase(): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) await sb.auth.signOut();
}

export async function restoreSupabaseSession(): Promise<AuthUser | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  if (!data.session?.user) return null;
  const u = data.session.user;
  const profile = await fetchProfile(u.id, u.email, data.session);
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: u.id,
    email: u.email ?? '',
    role: profile.role ?? ((meta.role as AuthRole) ?? 'commercial'),
    prenom: profile.prenom || (meta.prenom as string) || '',
    nom: profile.nom || (meta.nom as string) || '',
    societeId: profile.societeId,
    companyId: profile.companyId,
    membershipRole: profile.membershipRole,
    isPlatformAdmin: profile.isPlatformAdmin,
  };
}

export function onSupabaseAuthChange(cb: (user: AuthUser | null) => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange(async (_event, session) => {
    if (!session?.user) { cb(null); return; }
    const u = session.user;
    const profile = await fetchProfile(u.id, u.email, session);
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    cb({
      id: u.id,
      email: u.email ?? '',
      role: profile.role ?? ((meta.role as AuthRole) ?? 'commercial'),
      prenom: profile.prenom || (meta.prenom as string) || '',
      nom: profile.nom || (meta.nom as string) || '',
      societeId: profile.societeId,
      companyId: profile.companyId,
      membershipRole: profile.membershipRole,
      isPlatformAdmin: profile.isPlatformAdmin,
    });
  });
  return () => data.subscription.unsubscribe();
}

// Unified API
export async function restoreSession(): Promise<AuthUser | null> {
  if (isSupabaseConfigured) {
    return restoreSupabaseSession();
  }
  // Production sans Supabase: pas de session locale, pas d'admin bypass.
  if (IS_PROD) {
    saveLocalSession(null);
    return null;
  }
  if (!DEMO_MODE) {
    const existing = loadLocalSession();
    // Ne pas restaurer un compte local potentiellement admin hors mode démo explicite.
    if (existing) {
      saveLocalSession(null);
    }
    return null;
  }
  const existing = loadLocalSession();
  if (existing) return existing;
  // Demo auto-login uniquement en DEV + VITE_DEMO_MODE=true
  const demo = DEMO_ACCOUNTS.find((a) => a.role === 'commercial');
  if (!demo) return null;
  const user: AuthUser = { id: demo.email, email: demo.email, role: demo.role, prenom: demo.prenom, nom: demo.nom };
  saveLocalSession(user);
  return user;
}

export async function signIn(email: string, password: string): Promise<AuthUser> {
  if (isSupabaseConfigured) {
    return signInSupabase(email, password);
  }
  if (IS_PROD) {
    throw new Error('Authentification indisponible: Supabase Auth doit être configuré en production.');
  }
  if (!DEMO_MODE) {
    throw new Error('Mode local désactivé. Configurez Supabase ou activez VITE_DEMO_MODE=true uniquement en développement.');
  }
  const u = signInLocal(email, password);
  if (!u) throw new Error('Email ou mot de passe incorrect.');
  return u;
}

export async function signUp(email: string, password: string, prenom: string, nom: string): Promise<AuthUser> {
  if (isSupabaseConfigured) {
    return signUpSupabase(email, password, prenom, nom);
  }
  if (IS_PROD) {
    throw new Error('Inscription indisponible: Supabase Auth doit être configuré en production.');
  }
  if (!DEMO_MODE) {
    throw new Error('Inscription locale désactivée. Configurez Supabase Auth.');
  }
  return signUpLocal(email, password, prenom, nom);
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured) {
    await signOutSupabase();
  } else {
    signOutLocal();
  }
}

export async function signInWithGoogle(): Promise<void> {
  if (isSupabaseConfigured) {
    await signInWithGoogleSupabase();
    return;
  }
  throw new Error('La connexion Google nécessite Supabase. Configurez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.');
}

export function onAuthChange(cb: (user: AuthUser | null) => void): () => void {
  if (isSupabaseConfigured) {
    return onSupabaseAuthChange(cb);
  }
  return () => {};
}
