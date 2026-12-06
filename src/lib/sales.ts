import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId, loadJSON, saveJSON, LS } from './storage';
import type { Sale } from '../types';

const COL = 'sales';
const filt = (cid?: string | null) => { const c = cid ?? getCurrentCompanyId(); return c ? `companyId="${c}"` : ''; };
const knownSaleIds = new Set<string>();

function normalizeSale(r: any): Sale {
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return {
    ...r,
    equipments: Array.isArray(r.equipments) ? r.equipments : [],
    montantHT: Number(r.montantHT ?? 0),
    montantTTC: Number(r.montantTTC ?? 0),
    createdAt,
    updatedAt,
  } as Sale;
}

const merge = (remote: Sale[], local: Sale[], cid?: string | null) => {
  const byId = new Map<string, Sale>();
  for (const i of remote) byId.set(i.id, i);
  for (const i of local) {
    if (!byId.has(i.id) && (!cid || i.companyId === cid || !i.companyId)) byId.set(i.id, i);
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export async function fetchSales(companyId?: string): Promise<Sale[]> {
  const local = loadJSON<Sale[]>(LS.sales, []);
  const cid = companyId ?? getCurrentCompanyId();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    return cid ? local.filter((s: any) => !s.companyId || s.companyId === cid) : local;
  }
  try {
    const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeSale);
    remote.forEach((s) => knownSaleIds.add(s.id));
    const m = merge(remote, local, cid);
    saveJSON(LS.sales, m);
    return m;
  } catch (e) {
    console.warn('[MDWN] fetchSales pb:', e);
    return cid ? local.filter((s: any) => !s.companyId || s.companyId === cid) : local;
  }
}

export async function saveSale(s: Sale): Promise<void> {
  const id = /^[a-z0-9]{15}$/.test(s.id) ? s.id : genId();
  const payload = { ...s, id, updatedAt: Date.now(), companyId: s.companyId ?? getCurrentCompanyId() ?? undefined };
  if (!payload.companyId) throw new Error('Impossible de sauvegarder la vente : organisation introuvable.');
  if (!Number.isFinite(payload.montantHT) || payload.montantHT < 0 ||
      !Number.isFinite(payload.montantTTC) || payload.montantTTC < 0) {
    throw new Error('Montants de vente invalides.');
  }

  if (isPocketBaseConfigured && pb.authStore.isValid && payload.companyId) {
    if (knownSaleIds.has(id)) {
      try {
        await pb.collection(COL).update(id, payload as any);
      } catch {
        knownSaleIds.delete(id);
      }
    }
    if (!knownSaleIds.has(id)) {
      try {
        await pb.collection(COL).create(payload as any);
        knownSaleIds.add(id);
      } catch (e) {
        try {
          await pb.collection(COL).update(id, payload as any);
          knownSaleIds.add(id);
        } catch (updateError) {
          console.warn('[MDWN] saveSale pb:', updateError);
          throw updateError;
        }
      }
    }
  }

  const list = loadJSON<Sale[]>(LS.sales, []);
  const i = list.findIndex((x) => x.id === s.id || x.id === id);
  if (i >= 0) list[i] = payload as Sale; else list.unshift(payload as Sale);
  saveJSON(LS.sales, list);
}

export function createSaleRef(): string { const d = new Date(); return `VTE-${d.getFullYear()}-${Math.floor(Math.random() * 9000) + 1000}`; }

export async function validateSale(saleId: string): Promise<void> {
  const now = Date.now();
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    await pb.collection(COL).update(saleId, { statut: 'validee', validatedAt: now, updatedAt: now });
  }
  const list = loadJSON<Sale[]>(LS.sales, []);
  const i = list.findIndex((x) => x.id === saleId);
  if (i >= 0) {
    list[i] = { ...list[i], statut: 'validee', validatedAt: list[i].validatedAt ?? now, updatedAt: now };
    saveJSON(LS.sales, list);
  }
}

export function subscribeSales(cb: (items: Sale[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  let lastJson = '';
  const emit = (items: Sale[]) => {
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    saveJSON(LS.sales, items);
    cb(items);
  };
  const local = () => {
    const all = loadJSON<Sale[]>(LS.sales, []);
    emit(cid ? all.filter((s: any) => !s.companyId || s.companyId === cid) : all);
  };
  local();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const handler = async () => {
    try {
      const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeSale);
      remote.forEach((s) => knownSaleIds.add(s.id));
      emit(remote);
    } catch (e) {
      console.warn('[MDWN] subscribeSales pb:', e);
    }
  };
  void handler();
  pb.collection(COL).subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection(COL).unsubscribe('*').catch(() => {}); };
}
