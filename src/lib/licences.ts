import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbListAll } from './pb';
import { loadJSON, saveJSON, genId } from './storage';

export type LicenceStatut = 'disponible' | 'attribuee' | 'revoquee';
export type InvitationStatut = 'en_attente' | 'acceptee' | 'expiree' | 'revoquee';
export interface Licence { id: string; societeId: string; companyId?: string; commercialId?: string; email?: string; statut: LicenceStatut; assignedAt?: number; revokedAt?: number; createdAt: number; updatedAt?: number; planCode?: string; maxSeats?: number; }
export interface Invitation { id: string; societeId: string; companyId?: string; licenceId?: string; email: string; role: 'commercial' | 'admin'; token: string; statut: InvitationStatut; expiresAt: number; acceptedAt?: number; revokedAt?: number; createdAt: number; updatedAt?: number; createdBy?: string; }
interface LicencesData { licences: Licence[]; invitations: Invitation[]; }
const LS = 'mdwn.energy.licences.v1';
function load(): LicencesData { return loadJSON<LicencesData>(LS, { licences: [], invitations: [] }); }
function save(data: LicencesData): void {
  saveJSON(LS, data);
  if (JSON.stringify(load()) !== JSON.stringify(data)) {
    throw new Error("Impossible d'enregistrer les places et les invitations.");
  }
}
function randomToken(): string { const bytes = new Uint8Array(24); crypto.getRandomValues(bytes); return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''); }
function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error('Saisissez une adresse e-mail valide.');
  return normalized;
}
function companyIdForWrite(societeId: string): string {
  const companyId = societeId !== 'local' ? societeId : getCurrentCompanyId();
  if (!companyId) throw new Error("Votre compte n'est pas associé à une entreprise.");
  return companyId;
}
function reservedSeats(licences: Licence[], invitations: Invitation[], companyId: string, excludeLicenceId?: string): number {
  const assigned = licences.filter((lic) =>
    lic.id !== excludeLicenceId &&
    lic.statut === 'attribuee' &&
    (lic.societeId === companyId || lic.companyId === companyId),
  );
  const assignedIds = new Set(assigned.map((lic) => lic.id));
  const unassignedInvitations = invitations.filter((inv) =>
    inv.statut === 'en_attente' &&
    inv.licenceId !== excludeLicenceId &&
    (inv.societeId === companyId || inv.companyId === companyId) &&
    (!inv.licenceId || !assignedIds.has(inv.licenceId)),
  );
  return assigned.length + unassignedInvitations.length;
}

export async function listLicences(): Promise<Licence[]> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const cid = getCurrentCompanyId();
    if (!cid) throw new Error("Votre compte n'est pas associé à une entreprise.");
    const items = await pbListAll<any>('licenses', { perPage: 500, filter: `(companyId="${cid}" || societeId="${cid}")` });
    return items.map((l: any) => ({ ...l, societeId: l.societeId || l.companyId || '' })) as Licence[];
  }
  return load().licences.sort((a, b) => b.createdAt - a.createdAt);
}

export async function listInvitations(): Promise<Invitation[]> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const cid = getCurrentCompanyId();
    if (!cid) throw new Error("Votre compte n'est pas associé à une entreprise.");
    const items = await pbListAll<any>('invitations', { perPage: 500, filter: `(companyId="${cid}" || societeId="${cid}")` });
    const now = Date.now();
    return items
      .map((inv: any) => ({
        ...inv,
        societeId: inv.societeId || inv.companyId || '',
        statut: inv.statut === 'en_attente' && inv.expiresAt < now ? 'expiree' : inv.statut,
      }))
      .sort((a: any, b: any) => b.createdAt - a.createdAt) as Invitation[];
  }
  const data = load(); const now = Date.now(); let changed = false;
  data.invitations = data.invitations.map((inv) => { if (inv.statut === 'en_attente' && inv.expiresAt < now) { changed = true; return { ...inv, statut: 'expiree' }; } return inv; });
  if (changed) save(data);
  return data.invitations.sort((a, b) => b.createdAt - a.createdAt);
}

export async function ensureLicences(seats: number, societeId = 'local'): Promise<Licence[]> {
  const limitSeats = Math.max(1, Math.floor(seats));
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const cid = companyIdForWrite(societeId);
    const existing = (await listLicences()).filter((l) => l.societeId === cid || l.companyId === cid);
    const missing = Math.max(0, limitSeats - existing.length);
    const newLicences: Licence[] = [];
    const batch = pb.createBatch();
    for (let i = 0; i < missing; i++) {
      const lic: Licence = { id: genId(), societeId: cid, companyId: cid, statut: 'disponible', createdAt: Date.now(), maxSeats: limitSeats };
      batch.collection('licenses').create(lic as any);
      newLicences.push(lic);
    }
    if (newLicences.length) {
      try {
        await batch.send();
      } catch (error) {
        const latest = (await listLicences()).filter((l) => l.societeId === cid || l.companyId === cid);
        if (latest.length >= limitSeats) return latest;
        throw error;
      }
    }
    const persisted = (await listLicences()).filter((l) => l.societeId === cid || l.companyId === cid);
    if (persisted.length < limitSeats) throw new Error("Les places prévues n'ont pas toutes été enregistrées.");
    return persisted;
  }
  const data = load(); const active = data.licences.filter((l) => l.societeId === societeId); const missing = Math.max(0, limitSeats - active.length);
  for (let i = 0; i < missing; i++) data.licences.push({ id: genId(), societeId, statut: 'disponible', createdAt: Date.now(), maxSeats: limitSeats });
  if (missing > 0) save(data);
  return (await listLicences()).filter((l) => l.societeId === societeId);
}

export async function addLicences(count: number, societeId = 'local'): Promise<Licence[]> {
  const n = Math.max(1, Math.floor(count));
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const cid = companyIdForWrite(societeId);
    const created: Licence[] = [];
    const batch = pb.createBatch();
    for (let i = 0; i < n; i++) {
      const lic: Licence = { id: genId(), societeId: cid, companyId: cid, statut: 'disponible', createdAt: Date.now() };
      batch.collection('licenses').create(lic as any);
      created.push(lic);
    }
    await batch.send();
    const persisted = await listLicences();
    const confirmed = created.filter((createdLicence) =>
      persisted.some((lic) => lic.id === createdLicence.id && lic.statut === 'disponible'),
    );
    if (confirmed.length !== n) throw new Error("Les places n'ont pas toutes été enregistrées.");
    return confirmed;
  }
  const data = load(); for (let i = 0; i < n; i++) data.licences.push({ id: genId(), societeId, statut: 'disponible', createdAt: Date.now() }); save(data); return data.licences.slice(-n);
}

export async function removeAvailableLicence(licenceId: string): Promise<void> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const lic: any = await pb.collection('licenses').getOne(licenceId);
    if (lic?.statut === 'attribuee') throw new Error('Licence attribuée : révoquez-la avant suppression.');
    await pb.collection('licenses').delete(licenceId);
    if ((await listLicences()).some((item) => item.id === licenceId)) {
      throw new Error("La place n'a pas pu être supprimée.");
    }
    return;
  }
  const data = load(); const lic = data.licences.find((l) => l.id === licenceId); if (!lic) return; if (lic.statut === 'attribuee') throw new Error('Licence attribuée : révoquez-la avant suppression.'); data.licences = data.licences.filter((l) => l.id !== licenceId); save(data);
}

export async function assignLicence(licenceId: string, email: string, _commercialId?: string, maxSeats?: number): Promise<Invitation> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const companyId = companyIdForWrite('local');
    const normalizedEmail = normalizeEmail(email);
    const [licences, invitations] = await Promise.all([listLicences(), listInvitations()]);
    const companyLicences = licences.filter((l) => l.societeId === companyId || l.companyId === companyId);
    const licence = companyLicences.find((l) => l.id === licenceId);
    if (!licence) throw new Error('Licence introuvable.');
    if (licence.statut !== 'disponible') throw new Error('Cette place n’est plus disponible.');
    if (invitations.some((inv) => inv.statut === 'en_attente' && inv.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Une invitation est déjà en attente pour cette adresse e-mail.');
    }
    const limitSeats = Math.max(1, Math.floor(maxSeats ?? (companyLicences.length || 1)));
    if (reservedSeats(companyLicences, invitations, companyId) >= limitSeats) throw new Error(`Limite de sièges atteinte (${limitSeats}). Augmentez l'abonnement pour inviter un nouvel employé.`);
    const inv: Invitation = {
      id: genId(),
      societeId: companyId,
      companyId,
      licenceId,
      email: normalizedEmail,
      role: 'commercial',
      token: randomToken(),
      statut: 'en_attente',
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      createdAt: Date.now(),
      createdBy: pb.authStore.record?.id,
    };
    const batch = pb.createBatch();
    batch.collection('invitations').create(inv as any);
    batch.collection('licenses').update(licenceId, { statut: 'attribuee', email: inv.email, assignedAt: Date.now(), updatedAt: Date.now(), companyId });
    await batch.send();
    const [persistedLicences, persistedInvitations] = await Promise.all([listLicences(), listInvitations()]);
    if (persistedLicences.find((item) => item.id === licenceId)?.statut !== 'attribuee' || !persistedInvitations.some((item) => item.id === inv.id)) {
      throw new Error("L’attribution de la place n’a pas pu être vérifiée.");
    }
    return inv;
  }
  const normalizedEmail = normalizeEmail(email);
  const data = load(); const lic = data.licences.find((l) => l.id === licenceId); if (!lic) throw new Error('Licence introuvable.'); if (lic.statut === 'attribuee') throw new Error('Licence déjà attribuée. Révoquez-la avant réattribution.');
  if (data.invitations.some((inv) => inv.statut === 'en_attente' && inv.email.toLowerCase() === normalizedEmail)) throw new Error('Une invitation est déjà en attente pour cette adresse e-mail.');
  const inv: Invitation = { id: genId(), societeId: lic.societeId, licenceId: lic.id, email: normalizedEmail, role: 'commercial', token: randomToken(), statut: 'en_attente', expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, createdAt: Date.now() };
  lic.statut = 'attribuee'; lic.email = inv.email; lic.commercialId = _commercialId; lic.assignedAt = Date.now(); lic.revokedAt = undefined; data.invitations.push(inv); save(data); return inv;
}

export async function revokeLicence(licenceId: string): Promise<void> {
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const invitations = (await listInvitations()).filter((inv) => inv.licenceId === licenceId && inv.statut === 'en_attente');
    const batch = pb.createBatch();
    batch.collection('licenses').update(licenceId, { statut: 'revoquee', revokedAt: Date.now(), updatedAt: Date.now() });
    invitations.forEach((inv) => batch.collection('invitations').update(inv.id, { statut: 'revoquee', revokedAt: Date.now(), updatedAt: Date.now() }));
    await batch.send();
    const [licences, updatedInvitations] = await Promise.all([listLicences(), listInvitations()]);
    if (licences.find((item) => item.id === licenceId)?.statut !== 'revoquee' || updatedInvitations.some((inv) => invitations.some((pending) => pending.id === inv.id) && inv.statut === 'en_attente')) {
      throw new Error("La révocation de cette place n’a pas pu être vérifiée.");
    }
    return;
  }
  const data = load(); const lic = data.licences.find((l) => l.id === licenceId); if (!lic) return; lic.statut = 'revoquee'; lic.revokedAt = Date.now(); data.invitations = data.invitations.map((inv) => inv.licenceId === licenceId && inv.statut === 'en_attente' ? { ...inv, statut: 'revoquee', revokedAt: Date.now() } : inv); save(data);
}

export async function reassignLicence(licenceId: string, email: string, _commercialId?: string, maxSeats?: number): Promise<Invitation> {
  const normalizedEmail = normalizeEmail(email);
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    const companyId = companyIdForWrite('local');
    const [licences, invitations] = await Promise.all([listLicences(), listInvitations()]);
    const licence = licences.find((item) => item.id === licenceId && (item.societeId === companyId || item.companyId === companyId));
    if (!licence) throw new Error('Licence introuvable.');
    if (invitations.some((inv) => inv.licenceId !== licenceId && inv.statut === 'en_attente' && inv.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Une invitation est déjà en attente pour cette adresse e-mail.');
    }
    const pendingForLicence = invitations.filter((inv) => inv.licenceId === licenceId && inv.statut === 'en_attente');
    const limitSeats = Math.max(1, Math.floor(maxSeats ?? (licences.length || 1)));
    if (reservedSeats(licences, invitations, companyId, licenceId) >= limitSeats) throw new Error(`Limite de sièges atteinte (${limitSeats}). Augmentez l'abonnement pour inviter un nouvel employé.`);
    const inv: Invitation = { id: genId(), societeId: companyId, companyId, licenceId, email: normalizedEmail, role: 'commercial', token: randomToken(), statut: 'en_attente', expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, createdAt: Date.now(), createdBy: pb.authStore.record?.id };
    const batch = pb.createBatch();
    pendingForLicence.forEach((old) => batch.collection('invitations').update(old.id, { statut: 'revoquee', revokedAt: Date.now(), updatedAt: Date.now() }));
    batch.collection('licenses').update(licenceId, { statut: 'attribuee', email: normalizedEmail, assignedAt: Date.now(), revokedAt: 0, updatedAt: Date.now(), companyId });
    batch.collection('invitations').create(inv as any);
    await batch.send();
    const [persistedLicences, persistedInvitations] = await Promise.all([listLicences(), listInvitations()]);
    if (persistedLicences.find((item) => item.id === licenceId)?.email !== normalizedEmail || !persistedInvitations.some((item) => item.id === inv.id)) {
      throw new Error("La réattribution de cette place n’a pas pu être vérifiée.");
    }
    return inv;
  }
  const data = load();
  const licence = data.licences.find((item) => item.id === licenceId);
  if (!licence) throw new Error('Licence introuvable.');
  if (data.invitations.some((inv) => inv.licenceId !== licenceId && inv.statut === 'en_attente' && inv.email.toLowerCase() === normalizedEmail)) {
    throw new Error('Une invitation est déjà en attente pour cette adresse e-mail.');
  }
  data.invitations = data.invitations.map((inv) => inv.licenceId === licenceId && inv.statut === 'en_attente' ? { ...inv, statut: 'revoquee', revokedAt: Date.now() } : inv);
  const inv: Invitation = { id: genId(), societeId: licence.societeId, licenceId, email: normalizedEmail, role: 'commercial', token: randomToken(), statut: 'en_attente', expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, createdAt: Date.now() };
  licence.statut = 'attribuee';
  licence.email = normalizedEmail;
  licence.commercialId = _commercialId;
  licence.assignedAt = Date.now();
  licence.revokedAt = undefined;
  data.invitations.push(inv);
  save(data);
  return inv;
}

export function getInvitationLink(inv: Invitation): string { const url = new URL(window.location.origin + window.location.pathname); url.hash = `#/invite/${inv.token}`; return url.toString(); }
