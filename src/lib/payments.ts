import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId, loadJSON, saveJSON, LS } from './storage';
import type { Payment } from '../types';

const COL = 'payments';
const filt = (cid?: string | null) => { const c = cid ?? getCurrentCompanyId(); return c ? `companyId="${c}"` : ''; };
const knownPaymentIds = new Set<string>();

function normalizePayment(r: any): Payment {
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return { ...r, montant: Number(r.montant ?? 0), createdAt, updatedAt } as Payment;
}

const merge = (remote: Payment[], local: Payment[], cid?: string | null) => {
  const byId = new Map<string, Payment>();
  for (const i of remote) byId.set(i.id, i);
  for (const i of local) {
    if (!byId.has(i.id) && (!cid || i.companyId === cid || !i.companyId)) byId.set(i.id, i);
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export async function fetchPayments(companyId?: string): Promise<Payment[]> {
  const local = loadJSON<Payment[]>(LS.payments, []);
  const cid = companyId ?? getCurrentCompanyId();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
  try {
    const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizePayment);
    remote.forEach((p) => knownPaymentIds.add(p.id));
    const m = merge(remote, local, cid);
    saveJSON(LS.payments, m);
    return m;
  } catch (e) {
    console.warn('[MDWN] fetchPayments pb:', e);
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
}

export async function savePayment(p: Payment): Promise<void> {
  const id = /^[a-z0-9]{15}$/.test(p.id) ? p.id : genId();
  const payload = { ...p, id, updatedAt: Date.now(), companyId: p.companyId ?? getCurrentCompanyId() ?? undefined };
  if (!payload.companyId) throw new Error('Impossible de sauvegarder le paiement : organisation introuvable.');
  if (!Number.isFinite(payload.montant) || payload.montant <= 0) {
    throw new Error('Montant de paiement invalide.');
  }

  if (isPocketBaseConfigured && pb.authStore.isValid && payload.companyId) {
    const base = (pb as any).baseUrl || (import.meta as any).env?.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090';
    const token = (pb as any).authStore?.token || '';
    const headers: any = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = token;
    const url = base + '/api/collections/' + COL + '/records';
    if (knownPaymentIds.has(id)) {
      const resPatch = await fetch(url + '/' + encodeURIComponent(id), { method: 'PATCH', headers, body: JSON.stringify(payload) });
      if (!resPatch.ok) {
        const text = await resPatch.text().catch(() => '');
        throw new Error(text || 'savePayment failed');
      }
    } else {
      const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'savePayment failed');
      }
      knownPaymentIds.add(id);
    }
  }

  const list = loadJSON<Payment[]>(LS.payments, []);
  const i = list.findIndex((x) => x.id === p.id || x.id === id);
  if (i >= 0) list[i] = payload as Payment; else list.unshift(payload as Payment);
  saveJSON(LS.payments, list);
}

export function createPayment(partial: Partial<Payment>): Payment {
  const now = Date.now();
  return { id: partial.id ?? genId(), montant: partial.montant ?? 0, datePaiement: partial.datePaiement ?? new Date().toISOString().slice(0, 10), moyenPaiement: partial.moyenPaiement ?? 'virement', remboursement: partial.remboursement ?? false, createdAt: partial.createdAt ?? now, updatedAt: now, ...partial };
}

export function subscribePayments(cb: (items: Payment[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  let lastJson = '';
  const emit = (items: Payment[]) => {
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    saveJSON(LS.payments, items);
    cb(items);
  };
  const local = () => {
    const all = loadJSON<Payment[]>(LS.payments, []);
    emit(cid ? all.filter((i: any) => !i.companyId || i.companyId === cid) : all);
  };
  local();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const handler = async () => {
    try {
      const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizePayment);
      remote.forEach((p) => knownPaymentIds.add(p.id));
      emit(remote);
    } catch (e) {
      console.warn('[MDWN] subscribePayments pb:', e);
    }
  };
  void handler();
  pb.collection(COL).subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection(COL).unsubscribe('*').catch(() => {}); };
}
