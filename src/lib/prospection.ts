import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId, loadJSON, saveJSON } from './storage';
import { normalizeCoords } from './geocode';

export type StatutPassage = 'sans-reponse' | 'interesse' | 'rendez-vous' | 'refus' | 'deja-equipe';

export interface Passage {
  id: string;
  commercialId: string;
  commercialNom: string;
  lat: number | null;
  lng: number | null;
  adresse: string;
  statut: StatutPassage;
  note: string;
  photo: string;
  photoPath?: string;
  companyId?: string;
  ownerId?: string;
  prospectId?: string;
  createdAt: number;
  updatedAt?: number;
}

const LS_PASSAGES = 'mdwn.energy.passages.v1';
const COL = 'prospection_passages';
const filt = (cid?: string | null) => { const c = cid ?? getCurrentCompanyId(); return c ? `companyId="${c}"` : ''; };
const knownPassageIds = new Set<string>();

function normalizePassage(r: any): Passage {
  const { lat, lng } = normalizeCoords(r.lat, r.lng);
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  const photoFromFile = r.photoFile ? pb.files.getURL(r, r.photoFile) : '';
  return {
    ...r,
    lat,
    lng,
    photo: r.photo || photoFromFile || '',
    statut: (r.statut in STATUT_LABELS ? r.statut : 'sans-reponse') as StatutPassage,
    createdAt,
    updatedAt,
  } as Passage;
}

function mergePassages(remote: Passage[], local: Passage[]): Passage[] {
  const byId = new Map<string, Passage>();
  for (const p of remote) byId.set(p.id, p);
  for (const p of local) if (!byId.has(p.id)) byId.set(p.id, p);
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function fetchPassages(): Passage[] { return loadJSON<Passage[]>(LS_PASSAGES, []); }

export async function fetchPassagesCloud(companyId?: string): Promise<Passage[]> {
  const local = fetchPassages();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return local;
  const cid = companyId ?? getCurrentCompanyId();
  try {
    const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizePassage);
    remote.forEach((p) => knownPassageIds.add(p.id));
    const merged = mergePassages(remote, local.filter((p) => !cid || p.companyId === cid || !p.companyId));
    saveJSON(LS_PASSAGES, merged);
    return merged;
  } catch (e) {
    console.warn('[MDWN] fetchPassagesCloud pb:', e);
    return local;
  }
}

export function subscribePassages(cb: (passages: Passage[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  let lastJson = '';
  const emit = (items: Passage[]) => {
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    saveJSON(LS_PASSAGES, items);
    cb(items);
  };
  const emitLocal = () => {
    const local = fetchPassages();
    emit(cid ? local.filter((p) => !p.companyId || p.companyId === cid) : local);
  };
  emitLocal();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const handler = async () => {
    try {
      const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizePassage);
      remote.forEach((p) => knownPassageIds.add(p.id));
      emit(mergePassages(remote, fetchPassages().filter((p) => !cid || p.companyId === cid || !p.companyId)));
    } catch (e) {
      console.warn('[MDWN] subscribePassages pb:', e);
      emitLocal();
    }
  };
  void handler();
  pb.collection(COL).subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection(COL).unsubscribe('*').catch(() => {}); };
}

export async function persistPassage(p: Passage): Promise<void> {
  const id = /^[a-z0-9]{15}$/.test(p.id) ? p.id : genId();
  const list = fetchPassages();
  const i = list.findIndex((x) => x.id === p.id || x.id === id);
  const next = { ...p, id, updatedAt: Date.now(), companyId: p.companyId ?? getCurrentCompanyId() ?? undefined };
  if (i >= 0) list[i] = next as Passage; else list.unshift(next as Passage);
  saveJSON(LS_PASSAGES, list);
  if (isPocketBaseConfigured && pb.authStore.isValid && next.companyId) {
    if (knownPassageIds.has(id)) {
      try {
        await pb.collection(COL).update(id, next as any);
        return;
      } catch {
        knownPassageIds.delete(id);
      }
    }
    try {
      await pb.collection(COL).create(next as any);
      knownPassageIds.add(id);
    } catch {
      try {
        await pb.collection(COL).update(id, next as any);
        knownPassageIds.add(id);
      } catch (e) {
        console.warn('[MDWN] persistPassage pb:', e);
      }
    }
  }
}

export async function deletePassage(id: string): Promise<void> {
  saveJSON(LS_PASSAGES, fetchPassages().filter((p) => p.id !== id));
  knownPassageIds.delete(id);
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    try { await pb.collection(COL).delete(id); } catch (e) { console.warn('[MDWN] deletePassage pb:', e); }
  }
}

export async function uploadPassagePhoto(passageId: string, file: File): Promise<{ url: string; path: string } | null> {
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return null;
  try {
    const cid = getCurrentCompanyId() ?? '';
    const fd = new FormData();
    fd.append('file', file);
    fd.append('path', `passages/${passageId}/${file.name}`);
    if (cid) fd.append('companyId', cid);
    fd.append('createdAt', String(Date.now()));
    const rec: any = await pb.collection('documents').create(fd);
    const name = rec?.file;
    if (!name) return null;
    const url = pb.files.getURL(rec, name);
    return { url, path: name };
  } catch (e) {
    console.warn('[MDWN] uploadPassagePhoto pb:', e);
    return null;
  }
}

export function passagesParStatut(list?: Passage[]): Record<StatutPassage, number> {
  const counts: Record<StatutPassage, number> = { 'sans-reponse': 0, interesse: 0, 'rendez-vous': 0, refus: 0, 'deja-equipe': 0 };
  for (const p of (list ?? fetchPassages())) counts[p.statut]++;
  return counts;
}

export function passagesParCommercial(list?: Passage[]): { nom: string; count: number }[] {
  const map = new Map<string, number>();
  for (const p of (list ?? fetchPassages())) map.set(p.commercialNom, (map.get(p.commercialNom) ?? 0) + 1);
  return Array.from(map.entries()).map(([nom, count]) => ({ nom, count }));
}

export const STATUT_LABELS: Record<StatutPassage, string> = { 'sans-reponse': 'Sans réponse', interesse: 'Intéressé', 'rendez-vous': 'Rendez-vous', refus: 'Refus', 'deja-equipe': 'Déjà équipé' };
export const STATUT_COLORS: Record<StatutPassage, string> = { 'sans-reponse': '#94a3b8', interesse: '#22c55e', 'rendez-vous': '#3b82f6', refus: '#ef4444', 'deja-equipe': '#a855f7' };
