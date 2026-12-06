import { pb, isPocketBaseConfigured } from './pb';
import type { Simulation } from '../types';
export async function persistConsentRecord(sim: Simulation): Promise<void> {
  if (!isPocketBaseConfigured) return;
  if (!sim.consent?.acceptedCGU || !sim.consent?.acceptedContact) return;
  const companyId = sim.companyId ?? sim.societeId; if (!companyId) return;
  try {
    const existing = await pb.collection('consent_records').getList(1,1,{ filter: `simulationId="${sim.id}" && source="${sim.consent.source ?? 'simulation'}"` });
    if (existing.items.length > 0) return;
    await pb.collection('consent_records').create({ companyId, prospectId: sim.prospectId ?? null, simulationId: sim.id, clientName: `${sim.client.prenom ?? ''} ${sim.client.nom ?? ''}`.trim() || null, clientEmail: sim.client.email ?? null, clientPhone: sim.client.telephone ?? null, cguAccepted: Boolean(sim.consent.acceptedCGU), cguVersion: sim.consent.cguVersion, contactAccepted: Boolean(sim.consent.acceptedContact), contactVersion: sim.consent.consentVersion, consentText: sim.consent.consentText ?? null, source: sim.consent.source ?? 'simulation', userAgent: sim.consent.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : null), acceptedAt: sim.consent.consentedAt ? new Date(sim.consent.consentedAt).toISOString() : new Date().toISOString(), createdBy: sim.createdBy ?? sim.ownerId ?? null, createdAt: Date.now() } as any);
  } catch { /* best-effort */ }
}
