import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { loadJSON, saveJSON, genId } from './storage';

export type LicenceStatut = 'disponible' | 'attribuee' | 'revoquee';
export type InvitationStatut = 'en_attente' | 'acceptee' | 'expiree' | 'revoquee';

export interface Licence {
  id: string;
  societeId: string;
  commercialId?: string;
  email?: string;
  statut: LicenceStatut;
  assignedAt?: number;
  revokedAt?: number;
  createdAt: number;
  planCode?: string;
  maxSeats?: number;
}

export interface Invitation {
  id: string;
  societeId: string;
  licenceId?: string;
  email: string;
  role: 'commercial' | 'admin';
  token: string;
  statut: InvitationStatut;
  expiresAt: number;
  acceptedAt?: number;
  revokedAt?: number;
  createdAt: number;
  createdBy?: string;
}

interface LicencesData { licences: Licence[]; invitations: Invitation[]; }
const LS = 'mdwn.energy.licences.v1';

function load(): LicencesData { return loadJSON<LicencesData>(LS, { licences: [], invitations: [] }); }
function save(data: LicencesData): void { saveJSON(LS, data); }

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function getCurrentCompanyId(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data: u } = await sb.auth.getUser();
  const uid = u.user?.id;
  if (!uid) return null;
  const { data } = await sb.from('memberships').select('company_id').eq('user_id', uid).eq('is_active', true).limit(1).maybeSingle();
  return (data?.company_id as string | undefined) ?? null;
}

function mapLicense(r: any): Licence {
  const status = String(r.status ?? '').toLowerCase();
  const statut: LicenceStatut = status === 'revoked' || status === 'revoquee' ? 'revoquee' : status === 'assigned' || status === 'attribuee' || status === 'active' ? 'attribuee' : 'disponible';
  return {
    id: r.id,
    societeId: r.company_id ?? 'local',
    statut,
    assignedAt: r.starts_at ? new Date(r.starts_at).getTime() : undefined,
    revokedAt: r.revoked_at ? new Date(r.revoked_at).getTime() : undefined,
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
    planCode: r.plan_code ?? undefined,
    maxSeats: r.max_seats ?? undefined,
  };
}

function mapInvitation(r: any): Invitation {
  const now = Date.now();
  const expiresAt = r.expires_at ? new Date(r.expires_at).getTime() : now;
  let statut: InvitationStatut = 'en_attente';
  if (r.revoked_at) statut = 'revoquee';
  else if (r.accepted_at) statut = 'acceptee';
  else if (expiresAt < now) statut = 'expiree';
  return {
    id: r.id,
    societeId: r.company_id ?? 'local',
    licenceId: r.license_id ?? undefined,
    email: r.email ?? '',
    role: (r.role === 'admin' ? 'admin' : 'commercial'),
    token: '', // jamais exposé depuis la DB (hash uniquement)
    statut,
    expiresAt,
    acceptedAt: r.accepted_at ? new Date(r.accepted_at).getTime() : undefined,
    revokedAt: r.revoked_at ? new Date(r.revoked_at).getTime() : undefined,
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
    createdBy: r.invited_by ?? undefined,
  };
}

export async function listLicences(): Promise<Licence[]> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient();
    if (!sb) return [];
    const companyId = await getCurrentCompanyId();
    let q = sb.from('licenses').select('*').order('created_at', { ascending: false });
    if (companyId) q = q.eq('company_id', companyId);
    const { data, error } = await q;
    if (error) { console.warn('[MDWN] listLicences:', error.message); return []; }
    return (data ?? []).map(mapLicense);
  }
  return load().licences.sort((a, b) => b.createdAt - a.createdAt);
}

export async function listInvitations(): Promise<Invitation[]> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient();
    if (!sb) return [];
    const companyId = await getCurrentCompanyId();
    let q = sb.from('invitations').select('*').order('created_at', { ascending: false });
    if (companyId) q = q.eq('company_id', companyId);
    const { data, error } = await q;
    if (error) { console.warn('[MDWN] listInvitations:', error.message); return []; }
    return (data ?? []).map(mapInvitation);
  }
  const data = load();
  const now = Date.now();
  let changed = false;
  data.invitations = data.invitations.map((inv) => {
    if (inv.statut === 'en_attente' && inv.expiresAt < now) { changed = true; return { ...inv, statut: 'expiree' }; }
    return inv;
  });
  if (changed) save(data);
  return data.invitations.sort((a, b) => b.createdAt - a.createdAt);
}

export async function ensureLicences(seats: number, societeId = 'local'): Promise<Licence[]> {
  if (isSupabaseConfigured) {
    // En Supabase réel, les licences/sièges doivent être gérées par billing/Stripe/webhook + admin.
    // On ne crée pas automatiquement côté client.
    return listLicences();
  }
  const data = load();
  const active = data.licences.filter((l) => l.societeId === societeId);
  const missing = Math.max(0, seats - active.length);
  for (let i = 0; i < missing; i++) {
    data.licences.push({ id: genId(), societeId, statut: 'disponible', createdAt: Date.now() });
  }
  if (missing > 0) save(data);
  return (await listLicences()).filter((l) => l.societeId === societeId);
}

export async function assignLicence(licenceId: string, email: string, _commercialId?: string): Promise<Invitation> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error('Supabase indisponible.');
    const companyId = await getCurrentCompanyId();
    const { data: u } = await sb.auth.getUser();
    const uid = u.user?.id;
    if (!companyId || !uid) throw new Error('Session/company introuvable.');
    const tokenPlain = randomToken();
    const tokenHash = await sha256Hex(tokenPlain);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await sb.from('invitations').insert({
      company_id: companyId,
      email: email.trim().toLowerCase(),
      role: 'commercial',
      token_hash: tokenHash,
      invited_by: uid,
      expires_at: expiresAt,
    }).select('*').single();
    if (error) throw new Error(error.message);
    // Marquer licence comme attribuée si possible
    await sb.from('licenses').update({ status: 'assigned', starts_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', licenceId).eq('company_id', companyId);
    const inv = mapInvitation(data);
    inv.token = tokenPlain; // affiché une seule fois côté UI; idéalement envoyer par email via Edge Function
    return inv;
  }
  const data = load();
  const lic = data.licences.find((l) => l.id === licenceId);
  if (!lic) throw new Error('Licence introuvable.');
  if (lic.statut === 'attribuee') throw new Error('Licence déjà attribuée. Révoquez-la avant réattribution.');
  const inv: Invitation = { id: genId(), societeId: lic.societeId, licenceId: lic.id, email: email.trim().toLowerCase(), role: 'commercial', token: randomToken(), statut: 'en_attente', expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, createdAt: Date.now() };
  lic.statut = 'attribuee'; lic.email = inv.email; lic.commercialId = _commercialId; lic.assignedAt = Date.now(); lic.revokedAt = undefined;
  data.invitations.push(inv); save(data); return inv;
}

export async function revokeLicence(licenceId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient(); if (!sb) return;
    const companyId = await getCurrentCompanyId();
    await sb.from('licenses').update({ status: 'revoked', revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', licenceId).eq('company_id', companyId);
    // Révoquer invitations en attente liées si la colonne existe; sinon ignorer
    await sb.from('invitations').update({ revoked_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('company_id', companyId).is('accepted_at', null).is('revoked_at', null);
    return;
  }
  const data = load();
  const lic = data.licences.find((l) => l.id === licenceId);
  if (!lic) return;
  lic.statut = 'revoquee'; lic.revokedAt = Date.now();
  data.invitations = data.invitations.map((inv) => inv.licenceId === licenceId && inv.statut === 'en_attente' ? { ...inv, statut: 'revoquee', revokedAt: Date.now() } : inv);
  save(data);
}

export async function reassignLicence(licenceId: string, email: string, _commercialId?: string): Promise<Invitation> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient(); if (!sb) throw new Error('Supabase indisponible.');
    const companyId = await getCurrentCompanyId();
    await sb.from('licenses').update({ status: 'available', revoked_at: null, updated_at: new Date().toISOString() }).eq('id', licenceId).eq('company_id', companyId);
    return assignLicence(licenceId, email, _commercialId);
  }
  const data = load();
  const lic = data.licences.find((l) => l.id === licenceId);
  if (!lic) throw new Error('Licence introuvable.');
  lic.statut = 'disponible'; lic.email = undefined; lic.commercialId = undefined; lic.assignedAt = undefined; lic.revokedAt = undefined;
  save(data);
  return assignLicence(licenceId, email, _commercialId);
}

export function getInvitationLink(inv: Invitation): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.hash = `#/invite/${inv.token}`;
  return url.toString();
}
