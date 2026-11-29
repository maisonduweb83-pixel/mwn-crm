import { loadJSON, saveJSON } from './storage';

export interface SocieteParametres {
  societeId: string;
  nomCommercial: string;
  adresse: string;
  codePostal: string;
  ville: string;
  telephone: string;
  email: string;
  siteWeb: string;
  couleurPrimaire: string;
  logoUrl: string;
}

const LS_BRANDING = 'mdwn.energy.branding.v1';

const DEFAULT_BRANDING: SocieteParametres = {
  societeId: 'local',
  nomCommercial: 'Maison du Web Numérique',
  adresse: '226 rue du Général Michel Audeoud',
  codePostal: '83000',
  ville: 'Toulon',
  telephone: '06 95 38 63 28',
  email: 'maisonduweb83@gmail.com',
  siteWeb: '',
  couleurPrimaire: '#2563EB',
  logoUrl: '',
};

export function loadBranding(): SocieteParametres {
  const stored = loadJSON<SocieteParametres>(LS_BRANDING, DEFAULT_BRANDING);
  // Un paramétrage local enregistré sous l'ancienne marque est remplacé
  // par l'identité Maison du Web Numérique.
  if (stored.nomCommercial === "ON'NIVA" || stored.email === 'contact@on-niva.com') {
    return { ...DEFAULT_BRANDING };
  }
  return stored;
}

export function saveBranding(b: SocieteParametres): void {
  saveJSON(LS_BRANDING, b);
}

export function resetBranding(): void {
  saveJSON(LS_BRANDING, DEFAULT_BRANDING);
}
