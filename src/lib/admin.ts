import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId as storageGenId, loadJSON, saveJSON } from './storage';
import { normalizeCoords } from './geocode';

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
  updatedAt?: number;
  userId?: string;
  companyId?: string;
  membershipRole?: string;
  lastLat?: number | null;
  lastLng?: number | null;
  locationAccuracy?: number | null;
  lastPositionAt?: number | null;
  lastSeenAt?: number | null;
  isOnline?: boolean;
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
interface AdminData { commerciaux: Commercial[]; zones: Zone[]; }
function loadData(): AdminData { return loadJSON<AdminData>(LS_ADMIN, { commerciaux: [], zones: [] }); }
function saveData(data: AdminData): void { saveJSON(LS_ADMIN, data); }

export function ensureDemoAdminData(): void {
  const data = loadData();
  if (data.zones.length === 0) {
    data.zones = [{ id: storageGenId(), nom: 'Toulon', codePostalPrefix: '830', createdAt: Date.now() }];
    saveData(data);
  }
}

export function mapMembershipToCommercial(r: any): Commercial {
  const { lat, lng } = normalizeCoords(r.lastLat, r.lastLng);
  const lastSeenAt = typeof r.lastSeenAt === 'number' && r.lastSeenAt > 0 ? r.lastSeenAt : null;
  const lastPositionAt = typeof r.lastPositionAt === 'number' && r.lastPositionAt > 0 ? r.lastPositionAt : null;
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return {
    id: r.id,
    userId: r.userId || undefined,
    companyId: r.companyId || undefined,
    membershipRole: r.role || undefined,
    prenom: r.prenom ?? '',
    nom: r.nom ?? '',
    email: r.email ?? '',
    telephone: r.telephone ?? '',
    zone: r.zone ?? '',
    objectifMensuel: Number(r.objectifMensuel ?? 0),
    actif: r.isActive !== false,
    createdAt,
    updatedAt,
    lastLat: lat,
    lastLng: lng,
    locationAccuracy: typeof r.locationAccuracy === 'number' && r.locationAccuracy > 0 ? r.locationAccuracy : null,
    lastPositionAt,
    lastSeenAt,
    isOnline: Boolean(r.isOnline && lastSeenAt && Date.now() - lastSeenAt < 2 * 60 * 1000),
  };
}

export async function fetchCommerciaux(companyId?: string): Promise<Commercial[]> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const cid = companyId ?? getCurrentCompanyId();
    if (!cid) throw new Error("Votre compte n'est pas associé à une entreprise.");
    const records = await pbListAll<any>('memberships', { perPage: 500, filter: `companyId="${cid}"` });
    return records.map(mapMembershipToCommercial);
  }
  return loadData().commerciaux;
}

export function subscribeCommerciaux(cb: (items: Commercial[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    cb(loadData().commerciaux);
    return () => {};
  }
  let lastJson = '';
  const handler = async () => {
    const items = await fetchCommerciaux(cid ?? undefined);
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    cb(items);
  };
  void handler().catch((error) => console.warn('[MDWN] membership refresh failed:', error));
  pb.collection('memberships').subscribe('*', () => {
    void handler().catch((error) => console.warn('[MDWN] membership refresh failed:', error));
  }).catch((error) => console.warn('[MDWN] membership subscription failed:', error));
  return () => { pb.collection('memberships').unsubscribe('*').catch(() => {}); };
}

export async function persistCommercial(c: Commercial): Promise<void> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const companyId = c.companyId ?? getCurrentCompanyId() ?? '';
    const id = /^[a-z0-9_]{1,64}$/.test(c.id) ? c.id : storageGenId();
    const payload: any = {
      id,
      companyId,
      userId: c.userId ?? '',
      email: c.email ?? '',
      role: c.membershipRole ?? 'commercial',
      isActive: c.actif,
      prenom: c.prenom ?? '',
      nom: c.nom ?? '',
      telephone: c.telephone ?? '',
      zone: c.zone ?? '',
      objectifMensuel: Number(c.objectifMensuel ?? 0),
      createdAt: c.createdAt || Date.now(),
      updatedAt: Date.now(),
    };
    try {
      await pb.collection('memberships').update(id, payload);
    } catch {
      try {
        await pb.collection('memberships').create(payload);
      } catch (e) {
        console.warn('[MDWN] persistCommercial pb:', e);
        throw e;
      }
    }
    if (c.userId) {
      try { await pb.collection('users').update(c.userId, { prenom: c.prenom, nom: c.nom, email: c.email }); } catch { /* ignore */ }
    }
    return;
  }
  const data = loadData();
  const i = data.commerciaux.findIndex((x) => x.id === c.id);
  if (i >= 0) data.commerciaux[i] = c; else data.commerciaux.unshift(c);
  saveData(data);
}

export async function revokeCommercial(id: string): Promise<void> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    await pb.collection('memberships').update(id, { isActive: false, isOnline: false, updatedAt: Date.now() });
    return;
  }
  const data = loadData(); const i = data.commerciaux.findIndex((c) => c.id === id);
  if (i >= 0) { data.commerciaux[i] = { ...data.commerciaux[i], actif: false }; saveData(data); }
}

export async function deleteCommercial(id: string): Promise<void> { await revokeCommercial(id); }
export function fetchZones(): Zone[] { ensureDemoAdminData(); return loadData().zones; }
export function persistZone(z: Zone): void { const data = loadData(); const i = data.zones.findIndex((x) => x.id === z.id); if (i >= 0) data.zones[i] = z; else data.zones.unshift(z); saveData(data); }
export function deleteZone(id: string): void { const data = loadData(); data.zones = data.zones.filter((z) => z.id !== id); saveData(data); }

export async function setUserClaims(payload: { uid: string; companyId: string; role: 'admin' | 'commercial'; superAdmin: boolean }) {
  if (!isPocketBaseConfigured) throw new Error('PocketBase non configuré.');
  await pb.collection('users').update(payload.uid, { companyId: payload.companyId, societeId: payload.companyId, role: payload.role, isPlatformAdmin: payload.superAdmin });
  return { ok: true, uid: payload.uid, claims: payload };
}
