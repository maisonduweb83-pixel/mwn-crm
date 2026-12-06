import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId, loadJSON, saveJSON, LS } from './storage';
import type { Proposal, ProposalStatus } from '../types';

const COL = 'proposals';
const filt = (cid?: string | null) => { const c = cid ?? getCurrentCompanyId(); return c ? `companyId="${c}"` : ''; };
const knownProposalIds = new Set<string>();

function normalizeProposal(r: any): Proposal {
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return {
    ...r,
    totalHT: Number(r.totalHT ?? 0),
    totalTVA: Number(r.totalTVA ?? 0),
    totalTTC: Number(r.totalTTC ?? 0),
    createdAt,
    updatedAt,
  } as Proposal;
}

const merge = (remote: Proposal[], local: Proposal[], cid?: string | null) => {
  const byId = new Map<string, Proposal>();
  for (const i of remote) byId.set(i.id, i);
  for (const i of local) {
    if (!byId.has(i.id) && (!cid || i.companyId === cid || !i.companyId)) byId.set(i.id, i);
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export async function fetchProposals(companyId?: string): Promise<Proposal[]> {
  const local = loadJSON<Proposal[]>(LS.proposals, []);
  const cid = companyId ?? getCurrentCompanyId();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
  try {
    const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeProposal);
    remote.forEach((p) => knownProposalIds.add(p.id));
    const m = merge(remote, local, cid);
    saveJSON(LS.proposals, m);
    return m;
  } catch (e) {
    console.warn('[MDWN] fetchProposals pb:', e);
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out as T;
}

export async function saveProposal(p: Proposal): Promise<void> {
  const id = /^[a-z0-9]{15}$/.test(p.id) ? p.id : genId();
  const clean = stripUndefined({ ...p, id, updatedAt: Date.now(), companyId: p.companyId ?? getCurrentCompanyId() ?? undefined } as any) as any;
  if (!clean.companyId) throw new Error('Organisation introuvable pour l’enregistrement du devis.');
  if (isPocketBaseConfigured && pb.authStore.isValid && clean.companyId) {
    if (knownProposalIds.has(id)) {
      try {
        await pb.collection(COL).update(id, clean);
      } catch (e) {
        knownProposalIds.delete(id);
        throw e instanceof Error ? e : new Error('Échec de la mise à jour du devis.');
      }
    } else {
      try {
        await pb.collection(COL).create(clean);
        knownProposalIds.add(id);
      } catch (createError) {
        try {
          await pb.collection(COL).update(id, clean);
          knownProposalIds.add(id);
        } catch (updateError) {
          throw updateError instanceof Error ? updateError : createError;
        }
      }
    }
  }
  const list = loadJSON<Proposal[]>(LS.proposals, []);
  const i = list.findIndex((x) => x.id === p.id || x.id === id);
  if (i >= 0) list[i] = clean; else list.unshift(clean);
  saveJSON(LS.proposals, list);
}

export function createProposalRef(): string { const d = new Date(); return `PROP-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${Math.floor(Math.random() * 9000) + 1000}`; }
export function createDraftProposal(partial: Partial<Proposal>): Proposal { const now = Date.now(); return { id: partial.id ?? genId(), reference: partial.reference ?? createProposalRef(), status: (partial.status as ProposalStatus) ?? 'brouillon', totalHT: partial.totalHT ?? 0, totalTVA: partial.totalTVA ?? 0, totalTTC: partial.totalTTC ?? 0, createdAt: partial.createdAt ?? now, updatedAt: now, ...partial }; }

export function subscribeProposals(cb: (items: Proposal[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  let lastJson = '';
  const emit = (items: Proposal[]) => {
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    saveJSON(LS.proposals, items);
    cb(items);
  };
  const local = () => {
    const all = loadJSON<Proposal[]>(LS.proposals, []);
    emit(cid ? all.filter((i: any) => !i.companyId || i.companyId === cid) : all);
  };
  local();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const handler = async () => {
    try {
      const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeProposal);
      remote.forEach((p) => knownProposalIds.add(p.id));
      emit(remote);
    } catch (e) {
      console.warn('[MDWN] subscribeProposals pb:', e);
    }
  };
  void handler();
  pb.collection(COL).subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection(COL).unsubscribe('*').catch(() => {}); };
}
