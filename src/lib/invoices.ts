import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId, loadJSON, saveJSON, LS } from './storage';
import type { Invoice, Proposal, Prospect, Sale, Simulation } from '../types';

const COL = 'invoices';
const filt = (cid?: string | null) => { const c = cid ?? getCurrentCompanyId(); return c ? `companyId="${c}"` : ''; };
const knownInvoiceIds = new Set<string>();

function normalizeInvoice(r: any): Invoice {
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return {
    ...r,
    montantHT: Number(r.montantHT ?? 0),
    montantTVA: Number(r.montantTVA ?? 0),
    montantTTC: Number(r.montantTTC ?? 0),
    createdAt,
    updatedAt,
  } as Invoice;
}

export function invoicePrefix(type: Invoice['type']): string {
  if (type === 'avoir') return 'AVO';
  if (type === 'acompte') return 'ACP';
  if (type === 'solde') return 'SOL';
  return 'FAC';
}

export async function fetchInvoices(companyId?: string): Promise<Invoice[]> {
  const local = loadJSON<Invoice[]>(LS.invoices, []);
  const cid = companyId ?? getCurrentCompanyId();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    return cid ? local.filter((i: any) => !i.companyId || i.companyId === cid) : local;
  }
  try {
    const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeInvoice);
    remote.forEach((inv) => knownInvoiceIds.add(inv.id));
    saveJSON(LS.invoices, remote);
    return remote;
  } catch (e) {
    console.warn('[MDWN] fetchInvoices pb:', e);
    return cid ? local.filter((i: any) => !i.companyId || i.companyId === cid) : local;
  }
}

export async function fetchInvoiceById(id: string): Promise<Invoice | null> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    try {
      const rec = await pb.collection(COL).getOne(id);
      knownInvoiceIds.add(id);
      return normalizeInvoice(rec);
    } catch { /* fallback */ }
  }
  return loadJSON<Invoice[]>(LS.invoices, []).find((i) => i.id === id) ?? null;
}

export async function nextInvoiceNumber(companyId: string, prefix = 'FAC'): Promise<string> {
  const year = new Date().getFullYear();
  const list = await fetchInvoices(companyId);
  const re = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let maxSeq = 0;
  for (const inv of list) {
    if (inv.companyId && inv.companyId !== companyId) continue;
    const m = re.exec(String(inv.numero || ''));
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}-${year}-${String(maxSeq + 1).padStart(5, '0')}`;
}

const IMMUTABLE_AFTER_ISSUE: Array<keyof Invoice> = ['type', 'numero', 'montantHT', 'montantTVA', 'montantTTC', 'saleId', 'prospectId', 'relatedInvoiceId', 'companyId', 'clientNom'];

export function assertInvoiceMutable(existing: Invoice | undefined, next: Invoice): void {
  if (!existing) return;
  if (existing.statut === 'brouillon') return;
  for (const k of IMMUTABLE_AFTER_ISSUE) {
    if ((existing[k] ?? null) !== (next[k] ?? null)) {
      throw new Error(`Facture ${existing.numero || existing.id} émise: champ "${String(k)}" immuable. Créez un avoir.`);
    }
  }
  if (next.statut === 'brouillon') {
    throw new Error(`Facture ${existing.numero || existing.id} émise: retour brouillon interdit. Créez un avoir.`);
  }
}

export async function saveInvoice(inv: Invoice): Promise<void> {
  const id = /^[a-z0-9]{15}$/.test(inv.id) ? inv.id : genId();
  const payload = { ...inv, id, updatedAt: Date.now(), companyId: inv.companyId ?? getCurrentCompanyId() ?? undefined };
  const existing = await fetchInvoiceById(id);
  assertInvoiceMutable(existing ?? undefined, payload as Invoice);
  if (!payload.companyId) throw new Error('Impossible de sauvegarder la facture : organisation introuvable.');
  if (!Number.isFinite(payload.montantHT) || payload.montantHT < 0 ||
      !Number.isFinite(payload.montantTVA) || payload.montantTVA < 0 ||
      !Number.isFinite(payload.montantTTC) || payload.montantTTC < 0) {
    throw new Error('Montants de facture invalides.');
  }
  if (Math.abs(payload.montantHT + payload.montantTVA - payload.montantTTC) > 0.02) {
    throw new Error('Incohérence financière : montant HT + TVA doit égaler le montant TTC.');
  }

  if (isPocketBaseConfigured && pb.authStore.isValid && payload.companyId) {
    const base = (pb as any).baseUrl || (import.meta as any).env?.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090';
    const token = (pb as any).authStore?.token || '';
    const headers: any = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = token;
    const url = base + '/api/collections/' + COL + '/records';
    if (knownInvoiceIds.has(id) || existing) {
      const resPatch = await fetch(url + '/' + encodeURIComponent(id), { method: 'PATCH', headers, body: JSON.stringify(payload) });
      if (!resPatch.ok) {
        const text = await resPatch.text().catch(() => '');
        throw new Error(text || 'saveInvoice failed');
      }
      knownInvoiceIds.add(id);
    } else {
      const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'saveInvoice failed');
      }
      knownInvoiceIds.add(id);
    }
  }

  const list = loadJSON<Invoice[]>(LS.invoices, []);
  const i = list.findIndex((x) => x.id === inv.id || x.id === id);
  if (i >= 0) list[i] = payload as Invoice; else list.unshift(payload as Invoice);
  saveJSON(LS.invoices, list);
}

export function createDraftInvoice(partial: Partial<Invoice>): Invoice {
  const now = Date.now();
  return {
    id: partial.id ?? genId(),
    type: partial.type ?? 'facture',
    numero: partial.numero ?? '',
    statut: partial.statut ?? 'brouillon',
    montantHT: partial.montantHT ?? 0,
    montantTVA: partial.montantTVA ?? 0,
    montantTTC: partial.montantTTC ?? 0,
    createdAt: partial.createdAt ?? now,
    updatedAt: now,
    ...partial,
  };
}

export async function findActiveInvoiceForSale(companyId: string, saleId?: string, proposalId?: string): Promise<Invoice | null> {
  const list = await fetchInvoices(companyId);
  return list.find((inv) => {
    if (inv.statut === 'annulee' || inv.type === 'avoir') return false;
    if (saleId && inv.saleId === saleId) return true;
    if (proposalId && inv.proposalId === proposalId) return true;
    return false;
  }) ?? null;
}

export async function createInvoiceFromSale(
  sale: Sale,
  opts: {
    companyId?: string;
    ownerId?: string;
    commercialNom?: string;
    prospect?: Prospect | null;
    simulation?: Simulation | null;
    initialStatus?: 'brouillon' | 'emise';
  } = {},
): Promise<Invoice> {
  const companyId = opts.companyId ?? sale.companyId ?? getCurrentCompanyId() ?? undefined;
  if (!companyId) throw new Error('Impossible de créer la facture : organisation introuvable.');
  const dup = await findActiveInvoiceForSale(companyId, sale.id, sale.proposalId);
  if (dup) {
    throw new Error(`Une facture (${dup.numero || dup.id}) existe déjà pour cette vente.`);
  }
  const numero = await nextInvoiceNumber(companyId, 'FAC');
  const ht = Number(sale.montantHT || 0);
  const ttc = Number(sale.montantTTC || ht);
  const tva = Math.max(0, Math.round((ttc - ht) * 100) / 100);
  const p = opts.prospect;
  const simClient = opts.simulation?.client;
  const clientNom =
    sale.clientNom ||
    (p ? `${p.prenom ?? ''} ${p.nom ?? ''}`.trim() : '') ||
    (simClient ? `${simClient.prenom ?? ''} ${simClient.nom ?? ''}`.trim() : '') ||
    'Client';
  const status = opts.initialStatus ?? 'brouillon';
  const inv = createDraftInvoice({
    saleId: sale.id,
    proposalId: sale.proposalId,
    prospectId: sale.prospectId ?? p?.id,
    companyId,
    ownerId: opts.ownerId ?? sale.ownerId,
    commercialId: sale.commercialId ?? sale.ownerId,
    commercialNom: opts.commercialNom,
    clientNom,
    clientAdresse: p?.adresse ?? simClient?.adresse,
    clientCodePostal: p?.codePostal ?? simClient?.codePostal,
    clientVille: p?.ville ?? p?.commune ?? simClient?.ville,
    clientEmail: p?.email ?? simClient?.email,
    clientTelephone: p?.telephone ?? simClient?.telephone,
    reference: sale.reference,
    numero,
    type: 'facture',
    statut: status,
    montantHT: ht,
    montantTVA: tva,
    montantTTC: ttc,
    issuedAt: status === 'emise' ? Date.now() : undefined,
  });
  await saveInvoice(inv);
  return inv;
}

export async function createInvoiceFromProposal(
  proposal: Proposal,
  opts: {
    companyId?: string;
    ownerId?: string;
    commercialNom?: string;
    prospect?: Prospect | null;
    simulation?: Simulation | null;
    initialStatus?: 'brouillon' | 'emise';
  } = {},
): Promise<Invoice> {
  const companyId = opts.companyId ?? proposal.companyId ?? getCurrentCompanyId() ?? undefined;
  if (!companyId) throw new Error('Impossible de créer la facture : organisation introuvable.');
  const dup = await findActiveInvoiceForSale(companyId, undefined, proposal.id);
  if (dup) {
    throw new Error(`Une facture (${dup.numero || dup.id}) existe déjà pour cette proposition.`);
  }
  const numero = await nextInvoiceNumber(companyId, 'FAC');
  const ht = Number(proposal.totalHT || 0);
  const ttc = Number(proposal.totalTTC || ht);
  const tva = Number(proposal.totalTVA ?? Math.max(0, Math.round((ttc - ht) * 100) / 100));
  const p = opts.prospect;
  const simClient = opts.simulation?.client;
  const clientNom =
    (p ? `${p.prenom ?? ''} ${p.nom ?? ''}`.trim() : '') ||
    (simClient ? `${simClient.prenom ?? ''} ${simClient.nom ?? ''}`.trim() : '') ||
    `Proposition ${proposal.reference}`;
  const status = opts.initialStatus ?? 'brouillon';
  const inv = createDraftInvoice({
    proposalId: proposal.id,
    prospectId: proposal.prospectId ?? p?.id,
    companyId,
    ownerId: opts.ownerId ?? proposal.ownerId,
    commercialId: proposal.ownerId,
    commercialNom: opts.commercialNom,
    clientNom,
    clientAdresse: p?.adresse ?? simClient?.adresse,
    clientCodePostal: p?.codePostal ?? simClient?.codePostal,
    clientVille: p?.ville ?? p?.commune ?? simClient?.ville,
    clientEmail: p?.email ?? simClient?.email,
    clientTelephone: p?.telephone ?? simClient?.telephone,
    reference: proposal.reference,
    numero,
    type: 'facture',
    statut: status,
    montantHT: ht,
    montantTVA: tva,
    montantTTC: ttc,
    issuedAt: status === 'emise' ? Date.now() : undefined,
  });
  await saveInvoice(inv);
  return inv;
}

export async function emitInvoice(inv: Invoice): Promise<Invoice> {
  if (inv.statut !== 'brouillon') return inv;
  const next: Invoice = {
    ...inv,
    statut: 'emise',
    issuedAt: typeof inv.issuedAt === 'number' && inv.issuedAt > 0 ? inv.issuedAt : Date.now(),
    updatedAt: Date.now(),
  };
  await saveInvoice(next);
  return next;
}

export function subscribeInvoices(cb: (items: Invoice[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  let lastJson = '';
  const emit = (items: Invoice[]) => {
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    saveJSON(LS.invoices, items);
    cb(items);
  };
  const local = () => {
    const all = loadJSON<Invoice[]>(LS.invoices, []);
    emit(cid ? all.filter((i: any) => !i.companyId || i.companyId === cid) : all);
  };
  local();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const handler = async () => {
    try {
      const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeInvoice);
      remote.forEach((inv) => knownInvoiceIds.add(inv.id));
      emit(remote);
    } catch (e) {
      console.warn('[MDWN] subscribeInvoices pb:', e);
    }
  };
  void handler();
  pb.collection(COL).subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection(COL).unsubscribe('*').catch(() => {}); };
}
