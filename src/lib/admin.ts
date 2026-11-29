import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { loadJSON, saveJSON } from './storage';

export interface Commercial {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  zone: string;
  objectifMensuel: number;
  actif: boolean;
  createdAt: number;
  userId?: string;
  companyId?: string;
  membershipRole?: string;
}

export interface Zone {
  id: string;
  nom: string;
  codePostalPrefix: string;
  createdAt: number;
}

export interface AdminUser {
  id: string;
  email: string;
  role: 'admin' | 'commercial';
  prenom: string;
  nom: string;
  actif: boolean;
}

const LS_ADMIN = 'mdwn.energy.admin.v1';

interface AdminData {
  commerciaux: Commercial[];
  zones: Zone[];
}

function loadData(): AdminData {
  return loadJSON<AdminData>(LS_ADMIN, { commerciaux: [], zones: [] });
}

function saveData(data: AdminData): void {
  saveJSON(LS_ADMIN, data);
}

function genId(): string {
  return 'adm_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function splitName(displayName?: string | null): { prenom: string; nom: string } {
  const raw = (displayName ?? '').trim();
  if (!raw) return { prenom: '', nom: '' };
  const parts = raw.split(/\s+/).filter(Boolean);
  return { prenom: parts[0] ?? '', nom: parts.slice(1).join(' ') };
}

async function getCurrentCompanyId(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data: userData } = await sb.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return null;
  const { data } = await sb.from('memberships').select('company_id').eq('user_id', uid).eq('is_active', true).limit(1).maybeSingle();
  return (data?.company_id as string | undefined) ?? null;
}

export function ensureDemoAdminData(): void {
  if (isSupabaseConfigured) return;
  const data = loadData();
  if (data.commerciaux.length === 0) {
    data.commerciaux = [
      { id: genId(), prenom: 'Jean', nom: 'Moreau', email: 'jean.moreau@maisonduweb.fr', telephone: '06 11 11 11 11', zone: 'Toulon', objectifMensuel: 5, actif: true, createdAt: Date.now() },
      { id: genId(), prenom: 'Marie', nom: 'Durand', email: 'marie.durand@maisonduweb.fr', telephone: '06 22 22 22 22', zone: 'Var Est', objectifMensuel: 5, actif: true, createdAt: Date.now() },
      { id: genId(), prenom: 'Pierre', nom: 'Lambert', email: 'pierre.lambert@maisonduweb.fr', telephone: '06 33 33 33 33', zone: 'Bouches-du-Rhône', objectifMensuel: 5, actif: true, createdAt: Date.now() },
    ];
  }
  if (data.zones.length === 0) {
    data.zones = [
      { id: genId(), nom: 'Toulon', codePostalPrefix: '830', createdAt: Date.now() },
      { id: genId(), nom: 'Var Est', codePostalPrefix: '834', createdAt: Date.now() },
      { id: genId(), nom: 'Bouches-du-Rhône', codePostalPrefix: '13', createdAt: Date.now() },
    ];
  }
  saveData(data);
}

/* Commerciaux */
export async function fetchCommerciaux(): Promise<Commercial[]> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient();
    if (!sb) return [];
    const companyId = await getCurrentCompanyId();
    let query = sb.from('memberships').select('id, company_id, user_id, role, is_active, joined_at, created_at, profiles(display_name, avatar_url)').order('created_at', { ascending: false });
    if (companyId) query = query.eq('company_id', companyId);
    const { data, error } = await query;
    if (error) {
      console.warn('[MDWN] fetchCommerciaux memberships:', error.message);
      return [];
    }
    return (data ?? []).map((r: any) => {
      const profile = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const { prenom, nom } = splitName(profile?.display_name);
      return {
        id: r.id,
        userId: r.user_id,
        companyId: r.company_id,
        membershipRole: r.role,
        prenom,
        nom,
        email: '', // email non exposé via profiles; à enrichir via RPC/Edge Function sécurisée
        telephone: '',
        zone: '',
        objectifMensuel: 0,
        actif: Boolean(r.is_active),
        createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
      } as Commercial;
    });
  }
  ensureDemoAdminData();
  return loadData().commerciaux;
}

export async function persistCommercial(c: Commercial): Promise<void> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient();
    if (!sb) return;
    // Mise à jour limitée aux champs sûrs côté membership/profile
    if (c.id) {
      await sb.from('memberships').update({ is_active: c.actif, role: c.membershipRole ?? (c.actif ? 'member' : 'member'), updated_at: new Date().toISOString() }).eq('id', c.id);
    }
    if (c.userId && (c.prenom || c.nom)) {
      try {
        await sb.from('profiles').update({ display_name: `${c.prenom} ${c.nom}`.trim(), updated_at: new Date().toISOString() }).eq('id', c.userId);
      } catch { /* RLS/insert non autorisé */ }
    }
    return;
  }
  const data = loadData();
  const i = data.commerciaux.findIndex((x) => x.id === c.id);
  if (i >= 0) data.commerciaux[i] = c; else data.commerciaux.unshift(c);
  saveData(data);
}

export async function revokeCommercial(id: string): Promise<void> {
  if (isSupabaseConfigured) {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.from('memberships').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id);
    return;
  }
  const data = loadData();
  const i = data.commerciaux.findIndex((c) => c.id === id);
  if (i >= 0) {
    data.commerciaux[i] = { ...data.commerciaux[i], actif: false };
    saveData(data);
  }
}

// Compat: suppression conservée comme révocation (non destructive)
export async function deleteCommercial(id: string): Promise<void> {
  await revokeCommercial(id);
}

/* Zones (pas de table réelle dédiée pour l’instant - local) */
export function fetchZones(): Zone[] {
  ensureDemoAdminData();
  return loadData().zones;
}

export function persistZone(z: Zone): void {
  const data = loadData();
  const i = data.zones.findIndex((x) => x.id === z.id);
  if (i >= 0) data.zones[i] = z; else data.zones.unshift(z);
  saveData(data);
}

export function deleteZone(id: string): void {
  const data = loadData();
  data.zones = data.zones.filter((z) => z.id !== id);
  saveData(data);
}
