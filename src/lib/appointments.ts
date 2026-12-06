import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { genId, loadJSON, saveJSON, LS } from './storage';
import type { Appointment } from '../types';

const COL = 'appointments';
const filt = (cid?: string | null) => { const c = cid ?? getCurrentCompanyId(); return c ? `companyId="${c}"` : ''; };
const knownAppointmentIds = new Set<string>();

function normalizeAppointment(r: any): Appointment {
  const createdAt = typeof r.createdAt === 'number' && r.createdAt > 0
    ? r.createdAt
    : (r.created ? new Date(r.created).getTime() : Date.now());
  const updatedAt = typeof r.updatedAt === 'number' && r.updatedAt > 0
    ? r.updatedAt
    : (r.updated ? new Date(r.updated).getTime() : createdAt);
  return { ...r, createdAt, updatedAt } as Appointment;
}

const merge = (remote: Appointment[], local: Appointment[], cid?: string | null) => {
  const byId = new Map<string, Appointment>();
  for (const i of remote) byId.set(i.id, i);
  for (const i of local) {
    if (!byId.has(i.id) && (!cid || i.companyId === cid || !i.companyId)) byId.set(i.id, i);
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export async function fetchAppointments(companyId?: string): Promise<Appointment[]> {
  const local = loadJSON<Appointment[]>(LS.appointments, []);
  const cid = companyId ?? getCurrentCompanyId();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) {
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
  try {
    const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeAppointment);
    remote.forEach((a) => knownAppointmentIds.add(a.id));
    const m = merge(remote, local, cid);
    saveJSON(LS.appointments, m);
    return m;
  } catch (e) {
    console.warn('[MDWN] fetchAppointments pb:', e);
    return cid ? local.filter((p: any) => !p.companyId || p.companyId === cid) : local;
  }
}

export async function saveAppointment(a: Appointment): Promise<void> {
  const id = /^[a-z0-9]{15}$/.test(a.id) ? a.id : genId();
  const payload = { ...a, id, updatedAt: Date.now(), companyId: a.companyId ?? getCurrentCompanyId() ?? undefined };
  if (!payload.companyId) throw new Error('Organisation introuvable pour l’enregistrement du rendez-vous.');
  if (isPocketBaseConfigured && pb.authStore.isValid && payload.companyId) {
    if (knownAppointmentIds.has(id)) {
      try {
        await pb.collection(COL).update(id, payload as any);
      } catch (e) {
        knownAppointmentIds.delete(id);
        throw e instanceof Error ? e : new Error('Échec de la mise à jour du rendez-vous.');
      }
    } else {
      try {
        await pb.collection(COL).create(payload as any);
        knownAppointmentIds.add(id);
      } catch (createError) {
        try {
          await pb.collection(COL).update(id, payload as any);
          knownAppointmentIds.add(id);
        } catch (updateError) {
          throw updateError instanceof Error ? updateError : createError;
        }
      }
    }
  }
  const list = loadJSON<Appointment[]>(LS.appointments, []);
  const i = list.findIndex((x) => x.id === a.id || x.id === id);
  if (i >= 0) list[i] = payload as Appointment; else list.unshift(payload as Appointment);
  saveJSON(LS.appointments, list);
}

export function createAppointment(partial: Partial<Appointment>): Appointment {
  const now = Date.now();
  return { id: partial.id ?? genId(), clientNom: partial.clientNom ?? '', date: partial.date ?? new Date().toISOString().slice(0, 10), type: partial.type ?? 'visite-technique', statut: partial.statut ?? 'programme', createdAt: partial.createdAt ?? now, updatedAt: now, ...partial };
}

export function subscribeAppointments(cb: (items: Appointment[]) => void, companyId?: string): () => void {
  const cid = companyId ?? getCurrentCompanyId();
  let lastJson = '';
  const emit = (items: Appointment[]) => {
    const j = JSON.stringify(items);
    if (j === lastJson) return;
    lastJson = j;
    saveJSON(LS.appointments, items);
    cb(items);
  };
  const local = () => {
    const all = loadJSON<Appointment[]>(LS.appointments, []);
    emit(cid ? all.filter((i: any) => !i.companyId || i.companyId === cid) : all);
  };
  local();
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return () => {};
  const handler = async () => {
    try {
      const remote = (await pbListAll<any>(COL, { perPage: 500, filter: filt(cid) || undefined, sort: '-updated' })).map(normalizeAppointment);
      remote.forEach((a) => knownAppointmentIds.add(a.id));
      emit(remote);
    } catch (e) {
      console.warn('[MDWN] subscribeAppointments pb:', e);
    }
  };
  void handler();
  pb.collection(COL).subscribe('*', () => { void handler(); }).catch(() => {});
  return () => { pb.collection(COL).unsubscribe('*').catch(() => {}); };
}
