import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { loadJSON, saveJSON, LS, genId } from './storage';
import { normalizeCoords } from './geocode';
import type { Prospect, Simulation } from '../types';

const knownProspectIds = new Set<string>();
const knownSimIds = new Set<string>();

function companyFilter(cid?: string | null): string {
  const c = cid ?? getCurrentCompanyId();
  return c ? `companyId="${c}"` : '';
}

function isValidPbId(id: string | undefined): id is string {
  return Boolean(id && /^[a-z0-9]{15}$/.test(id));
}

function normalizeProspect(r: any): Prospect {
  const { lat, lng } = normalizeCoords(r.lat, r.lng);
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return {
    ...r,
    commune: r.commune || r.ville || '',
    lat,
    lng,
    locationStatus: lat != null && lng != null ? 'ok' : (r.locationStatus || undefined),
    createdAt,
    updatedAt,
  } as Prospect;
}

function normalizeSimulation(r: any): Simulation {
  const { lat, lng } = normalizeCoords(r.lat, r.lng);
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return {
    ...r,
    client: r.client ?? { nom: '', prenom: '', telephone: '', adresse: '', codePostal: '', ville: '' },
    logement: r.logement ?? { type: 'maison', surface: 120, occupants: 2, anneeConstruction: '', proprietaire: true, chauffageActuel: '', eauChaudeActuel: '' },
    solutions: Array.isArray(r.solutions) ? r.solutions : [],
    options: Array.isArray(r.options) ? r.options : [],
    lat,
    lng,
    locationStatus: lat != null && lng != null ? 'ok' : (r.locationStatus || undefined),
    createdAt,
    updatedAt,
  } as Simulation;
}

export async function fetchProspects(companyId?: string): Promise<Prospect[]> {
  const local = loadJSON<Prospect[]>(LS.prospects, []);
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    const cid = companyId ?? getCurrentCompanyId();
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
  const cid = companyId ?? getCurrentCompanyId();
  try {
    const filter = companyFilter(cid);
    const remote = (await pbListAll<any>('prospects', { perPage: 500, filter: filter || undefined, sort: '-updated' })).map(normalizeProspect);
    remote.forEach((p) => knownProspectIds.add(p.id));
    saveJSON(LS.prospects, remote);
    return remote;
  } catch (e) {
    console.warn('[MDWN] fetchProspects pb:', e);
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
}

export async function persistProspect(p: Prospect): Promise<void> {
  const id = isValidPbId(p.id) ? p.id : genId();
  const payload = {
    ...p,
    id,
    updatedAt: Date.now(),
    companyId: p.companyId ?? getCurrentCompanyId() ?? undefined,
  };
  if (!payload.companyId) throw new Error('Organisation introuvable pour l’enregistrement du prospect.');
  if (isPocketBaseConfigured && pb.authStore.isValid && payload.companyId) {
    if (knownProspectIds.has(id)) {
      try {
        await pb.collection('prospects').update(id, payload as any);
      } catch {
        knownProspectIds.delete(id);
        try {
          await pb.collection('prospects').create(payload as any);
          knownProspectIds.add(id);
        } catch (e) {
          throw e instanceof Error ? e : new Error('Échec de la sauvegarde du prospect.');
        }
      }
    } else {
      try {
      await pb.collection('prospects').create(payload as any);
      knownProspectIds.add(id);
      } catch (e) {
        throw e instanceof Error ? e : new Error('Échec de la sauvegarde du prospect.');
      }
    }
  }
  const list = loadJSON<Prospect[]>(LS.prospects, []);
  const i = list.findIndex((x) => x.id === p.id || x.id === id);
  if (i >= 0) list[i] = payload as Prospect; else list.unshift(payload as Prospect);
  saveJSON(LS.prospects, list);
}

export async function fetchSimulations(companyId?: string): Promise<Simulation[]> {
  const local = loadJSON<Simulation[]>(LS.sims, []);
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    const cid = companyId ?? getCurrentCompanyId();
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
  const cid = companyId ?? getCurrentCompanyId();
  try {
    const filter = companyFilter(cid);
    const remote = (await pbListAll<any>('simulation', { perPage: 500, filter: filter || undefined, sort: '-updated' })).map(normalizeSimulation);
    remote.forEach((s) => knownSimIds.add(s.id));
    saveJSON(LS.sims, remote);
    return remote;
  } catch (e) {
    console.warn('[MDWN] fetchSimulations pb:', e);
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
}

export async function persistSimulation(s: Simulation): Promise<void> {
  const id = isValidPbId(s.id) ? s.id : genId();
  const payload = {
    ...s,
    id,
    updatedAt: Date.now(),
    companyId: s.companyId ?? getCurrentCompanyId() ?? undefined,
  };
  if (!payload.companyId) throw new Error('Organisation introuvable pour l’enregistrement de la simulation.');
  if (isPocketBaseConfigured && pb.authStore.isValid && payload.companyId) {
    if (knownSimIds.has(id)) {
      try {
        await pb.collection('simulation').update(id, payload as any);
      } catch {
        knownSimIds.delete(id);
        try {
          await pb.collection('simulation').create(payload as any);
          knownSimIds.add(id);
        } catch (e) {
          throw e instanceof Error ? e : new Error('Échec de la sauvegarde de la simulation.');
        }
      }
    } else {
      try {
      await pb.collection('simulation').create(payload as any);
      knownSimIds.add(id);
      } catch (e) {
        throw e instanceof Error ? e : new Error('Échec de la sauvegarde de la simulation.');
      }
    }
  }
  const list = loadJSON<Simulation[]>(LS.sims, []);
  const i = list.findIndex((x) => x.id === s.id || x.id === id);
  if (i >= 0) list[i] = payload as Simulation; else list.unshift(payload as Simulation);
  saveJSON(LS.sims, list);
}

export async function deleteProspect(id: string): Promise<void> {
  saveJSON(LS.prospects, loadJSON<Prospect[]>(LS.prospects, []).filter((p) => p.id !== id));
  knownProspectIds.delete(id);
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    try { await pb.collection('prospects').delete(id); } catch (e) { console.warn('[MDWN] deleteProspect pb:', e); }
  }
}

export async function deleteSimulation(id: string): Promise<void> {
  saveJSON(LS.sims, loadJSON<Simulation[]>(LS.sims, []).filter((s) => s.id !== id));
  knownSimIds.delete(id);
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    try { await pb.collection('simulation').delete(id); } catch (e) { console.warn('[MDWN] deleteSimulation pb:', e); }
  }
}

export function subscribeProspects(cb: (items: Prospect[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  const emitLocal = () => {
    const local = loadJSON<Prospect[]>(LS.prospects, []);
    cb(cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local);
  };
  emitLocal();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  let lastJson = '';
  const handler = async () => {
    try {
      const filter = companyFilter(cid);
      const remote = (await pbListAll<any>('prospects', { perPage: 500, filter: filter || undefined, sort: '-updated' })).map(normalizeProspect);
      remote.forEach((p) => knownProspectIds.add(p.id));
      const j = JSON.stringify(remote);
      if (j === lastJson) return;
      lastJson = j;
      saveJSON(LS.prospects, remote);
      cb(remote);
    } catch (e) {
      console.warn('[MDWN] subscribeProspects pb:', e);
    }
  };
  void handler();
  pb.collection('prospects').subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection('prospects').unsubscribe('*').catch(() => {}); };
}

export function subscribeSimulations(cb: (items: Simulation[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  const emitLocal = () => {
    const local = loadJSON<Simulation[]>(LS.sims, []);
    cb(cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local);
  };
  emitLocal();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  let lastJson = '';
  const handler = async () => {
    try {
      const filter = companyFilter(cid);
      const remote = (await pbListAll<any>('simulation', { perPage: 500, filter: filter || undefined, sort: '-updated' })).map(normalizeSimulation);
      remote.forEach((s) => knownSimIds.add(s.id));
      const j = JSON.stringify(remote);
      if (j === lastJson) return;
      lastJson = j;
      saveJSON(LS.sims, remote);
      cb(remote);
    } catch (e) {
      console.warn('[MDWN] subscribeSimulations pb:', e);
    }
  };
  void handler();
  pb.collection('simulation').subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection('simulation').unsubscribe('*').catch(() => {}); };
}
