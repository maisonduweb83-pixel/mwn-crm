import { pb, isPocketBaseConfigured } from './pb';

export type AuthRole = 'admin' | 'commercial';

export interface AuthUser {
  id: string;
  email: string;
  role: AuthRole;
  prenom: string;
  nom: string;
  societeId?: string;
  companyId?: string;
  membershipRole?: string;
  isPlatformAdmin?: boolean;
}

export const IS_PROD = import.meta.env.PROD;
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true' && !IS_PROD;
export const LOCAL_AUTH_ENABLED = !IS_PROD && DEMO_MODE;
export const CLOUD_AUTH_REQUIRED = false;

function mapRecord(r: any): AuthUser {
  const companyId = r?.companyId ?? r?.societeId ?? undefined;
  const isPlatformAdmin = r?.isPlatformAdmin === true || r?.superAdmin === true || r?.isadmin === true;
  const role: AuthRole = isPlatformAdmin || r?.role === 'admin' || r?.role === 'owner' ? 'admin' : 'commercial';
  return {
    id: r.id,
    email: r.email ?? '',
    role,
    prenom: r.prenom ?? r.firstName ?? r.name ?? (r.email ? String(r.email).split('@')[0] : ''),
    nom: r.nom ?? r.lastName ?? '',
    companyId,
    societeId: companyId,
    membershipRole: r.membershipRole ?? r.role ?? undefined,
    isPlatformAdmin,
  };
}

export function getLocalSession(): AuthUser | null { return null; }

export async function restoreSession(): Promise<AuthUser | null> {
  if (!isPocketBaseConfigured) return null;
  try {
    if (pb.authStore.isValid && pb.authStore.record) {
      try { await pb.collection('users').authRefresh(); } catch { /* keep local token if refresh fails */ }
      return pb.authStore.record ? mapRecord(pb.authStore.record) : null;
    }
  } catch (e) {
    console.warn('[MDWN] restoreSession PB:', e);
  }
  return null;
}

export async function signIn(email: string, password: string): Promise<AuthUser> {
  const auth = await pb.collection('users').authWithPassword(email, password);
  return mapRecord(auth.record);
}

export async function signUp(email: string, password: string, prenom: string, nom: string): Promise<AuthUser> {
  const data = {
    email,
    password,
    passwordConfirm: password,
    prenom,
    nom,
    role: 'commercial',
    companyId: '',
    isPlatformAdmin: false,
  };
  await pb.collection('users').create(data);
  const auth = await pb.collection('users').authWithPassword(email, password);
  return mapRecord(auth.record);
}

export async function signOut(): Promise<void> {
  pb.authStore.clear();
}

export async function signInWithGoogle(): Promise<void> {
  try {
    await pb.collection('users').authWithOAuth2({ provider: 'google' });
  } catch (e: any) {
    const msg = String(e?.message || e || '');
    if (/cancel|closed|popup/i.test(msg)) {
      throw new Error('Connexion Google annulée.');
    }
    if (/not configured|missing|provider/i.test(msg) || e?.status === 400 || e?.status === 404) {
      throw new Error("Google OAuth n'est pas configuré dans PocketBase. Configurez le provider Google dans l'admin PocketBase (Collections > users > OAuth2).");
    }
    throw e instanceof Error ? e : new Error('Connexion Google impossible.');
  }
}

export function onAuthChange(cb: (user: AuthUser | null) => void): () => void {
  cb(pb.authStore.isValid && pb.authStore.record ? mapRecord(pb.authStore.record) : null);
  return pb.authStore.onChange((_token, record) => {
    cb(record ? mapRecord(record) : null);
  });
}

export async function refreshAuthClaims(): Promise<AuthUser | null> {
  if (!pb.authStore.isValid) return null;
  try { await pb.collection('users').authRefresh(); } catch (e) { console.warn('[MDWN] refreshAuthClaims:', e); }
  return pb.authStore.record ? mapRecord(pb.authStore.record) : null;
}
