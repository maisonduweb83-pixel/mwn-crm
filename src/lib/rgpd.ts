import { loadJSON, saveJSON } from './storage';
import type { Prospect, Simulation } from '../types';

const LS_CONSENT = 'mdwn.energy.consent.v1';

export interface Consentement {
  cookies: boolean;
  analytics: boolean;
  marketing: boolean;
  date: number;
  version: string;
}

export function getConsentement(): Consentement | null {
  return loadJSON<Consentement | null>(LS_CONSENT, null);
}

export function enregistrerConsentement(c: Omit<Consentement, 'date' | 'version'>): Consentement {
  const consent: Consentement = { ...c, date: Date.now(), version: '1.0' };
  saveJSON(LS_CONSENT, consent);
  return consent;
}

export function aConsenti(): boolean {
  return getConsentement() !== null;
}

// Export des données personnelles (RGPD art. 20)
export function exporterDonneesUtilisateur(userId: string): string {
  const sims = loadJSON<Simulation[]>('mdwn.energy.sims.v1', []);
  const pros = loadJSON<Prospect[]>('mdwn.energy.prospects.v1', []);
  const payload = { userId, exportDate: new Date().toISOString(), simulations: sims, prospects: pros };
  return JSON.stringify(payload, null, 2);
}

// Droit à l'oubli (RGPD art. 17) — suppression locale
export function supprimerDonneesUtilisateur(): void {
  saveJSON('mdwn.energy.sims.v1', []);
  saveJSON('mdwn.energy.prospects.v1', []);
  saveJSON('mdwn.energy.drafts.v1', []);
  saveJSON('mdwn.energy.pending.v1', []);
  localStorage.removeItem('mdwn.energy.auth.v1.session');
  localStorage.removeItem('mdwn.energy.auth.v1.accounts');
}
