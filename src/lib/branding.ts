import { loadJSON, saveJSON } from './storage';

export type MediaZone =
  | 'none'
  | 'landing-hero'
  | 'landing-preuve'
  | 'dashboard-banniere'
  | 'proposition-entete'
  | 'proposition-pied'
  | 'email-signature'
  | 'page-headers'
  | 'partners'
  | 'email-signature-footer'
  | 'simulation-recap';

export const IMAGE_MEDIA_ZONES: Array<{ id: MediaZone; label: string }> = [
  { id: 'none', label: 'Non affiché' },
  { id: 'page-headers', label: 'En-têtes de pages' },
  { id: 'partners', label: 'Nos partenaires' },
  { id: 'email-signature-footer', label: 'Email & Signature / Pied de page' },
];

export const VIDEO_MEDIA_ZONES: Array<{ id: MediaZone; label: string }> = [
  { id: 'simulation-recap', label: 'Simulation (récapitulatif)' },
];

// Compat rétro : anciens écrans peuvent encore importer MEDIA_ZONES.
export const MEDIA_ZONES = IMAGE_MEDIA_ZONES;

export type LogoPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'none';
export type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export const LOGO_SIZE_PRESETS: Record<LogoSize, { label: string; width: number; margin: number; slotPx: number; imgPx: number }> = {
  xs: { label: 'Très petite', width: 72, margin: 12, slotPx: 32, imgPx: 28 },
  sm: { label: 'Petite', width: 96, margin: 16, slotPx: 40, imgPx: 34 },
  md: { label: 'Moyenne', width: 128, margin: 24, slotPx: 52, imgPx: 44 },
  lg: { label: 'Grande', width: 176, margin: 28, slotPx: 72, imgPx: 62 },
  xl: { label: 'Très grande', width: 224, margin: 32, slotPx: 96, imgPx: 84 },
};

export function resolveLogoSize(branding: Pick<SocieteParametres, 'logoSize' | 'logoWidth'> | null | undefined): LogoSize {
  const raw = String(branding?.logoSize ?? '');
  if (raw in LOGO_SIZE_PRESETS) return raw as LogoSize;
  if (raw === 'small') return 'sm';
  if (raw === 'medium') return 'md';
  if (raw === 'large') return 'lg';
  const w = Number(branding?.logoWidth ?? 128);
  if (w <= 84) return 'xs';
  if (w <= 108) return 'sm';
  if (w <= 150) return 'md';
  if (w <= 200) return 'lg';
  return 'xl';
}

export function getLogoSizePreset(branding: Pick<SocieteParametres, 'logoSize' | 'logoWidth'> | null | undefined) {
  const key = resolveLogoSize(branding);
  return { key, ...LOGO_SIZE_PRESETS[key] };
}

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
  couleurSecondaire?: string;
  logoUrl: string;
  logoPosition?: LogoPosition;
  logoSize?: LogoSize;
  logoWidth?: number;
  logoMargin?: number;
  // Légal / facturation
  siret?: string;
  tvaIntracom?: string;
  formeJuridique?: string;
  capitalSocial?: string;
  rcs?: string;
  iban?: string;
  bic?: string;
  mentionsLegales?: string;
  conditionsPaiement?: string;
  penalitesRetard?: string;
  indemniteRecouvrement?: string;
  conditionsDevis?: string;
  // Consentement
  texteConsentementContact?: string;
  // Médias externes (URLs uniquement, pour préserver les performances)
  imageUrl1?: string;
  imageUrl2?: string;
  imageUrl3?: string;
  videoUrl1?: string;
  videoUrl2?: string;
  videoUrl3?: string;
  imageZone1?: MediaZone;
  imageZone2?: MediaZone;
  imageZone3?: MediaZone;
  videoZone1?: MediaZone;
  videoZone2?: MediaZone;
  videoZone3?: MediaZone;
  /** Page de simulation (1-6) où afficher la vidéo, ou 'none'. Indépendant de videoZone. */
  videoPage1?: 'none' | '1' | '2' | '3' | '4' | '5' | '6';
  videoPage2?: 'none' | '1' | '2' | '3' | '4' | '5' | '6';
  videoPage3?: 'none' | '1' | '2' | '3' | '4' | '5' | '6';
  /** Position des blocs médias (partenaires/vidéos) dans la simulation. */
  simulationMediaSide?: 'left' | 'right';
  simulationPartnersSide?: 'left' | 'right';
  simulationPartnersSize?: 'small' | 'medium' | 'large';
  simulationVideoSide?: 'left' | 'right';
  simulationVideoSize?: 'small' | 'medium' | 'large';
}

export const SIMULATION_VIDEO_PAGE_OPTIONS: Array<{ id: 'none' | '1' | '2' | '3' | '4' | '5' | '6'; label: string }> = [
  { id: 'none', label: 'Ne pas afficher dans le questionnaire' },
  { id: '1', label: 'Page 1 - Simulation' },
  { id: '2', label: 'Page 2 - Simulation' },
  { id: '3', label: 'Page 3 - Simulation' },
  { id: '4', label: 'Page 4 - Simulation' },
  { id: '5', label: 'Page 5 - Simulation' },
  { id: '6', label: 'Page 6 - Simulation' },
];

const LS_BRANDING = 'mdwn.energy.branding.v1';

const DEFAULT_BRANDING: SocieteParametres = {
  societeId: 'local',
  nomCommercial: 'Mon organisation',
  adresse: '',
  codePostal: '',
  ville: '',
  telephone: '',
  email: '',
  siteWeb: '',
  couleurPrimaire: '#2563EB',
  couleurSecondaire: '#0F172A',
  logoUrl: '',
  logoPosition: 'top-left',
  logoSize: 'md',
  logoWidth: 120,
  logoMargin: 24,
  siret: '',
  tvaIntracom: '',
  formeJuridique: '',
  capitalSocial: '',
  rcs: '',
  iban: '',
  bic: '',
  mentionsLegales: 'Document indicatif. Les informations doivent être validées avant tout engagement contractuel.',
  conditionsPaiement: '',
  penalitesRetard: '',
  indemniteRecouvrement: '',
  conditionsDevis: '',
  texteConsentementContact: '',
  imageUrl1: '',
  imageUrl2: '',
  imageUrl3: '',
  videoUrl1: '',
  videoUrl2: '',
  videoUrl3: '',
  imageZone1: 'none',
  imageZone2: 'none',
  imageZone3: 'none',
  videoZone1: 'none',
  videoZone2: 'none',
  videoZone3: 'none',
  videoPage1: 'none',
  videoPage2: 'none',
  videoPage3: 'none',
  simulationMediaSide: 'right',
  simulationPartnersSide: 'right',
  simulationPartnersSize: 'medium',
  simulationVideoSide: 'right',
  simulationVideoSize: 'medium',
};

export function loadBranding(): SocieteParametres {
  const stored = loadJSON<Partial<SocieteParametres>>(LS_BRANDING, DEFAULT_BRANDING);
  if (stored.nomCommercial === "ON'NIVA" || stored.email === 'contact@on-niva.com') {
    return { ...DEFAULT_BRANDING };
  }
  const merged = { ...DEFAULT_BRANDING, ...stored };
  const logoSize = resolveLogoSize(merged);
  const preset = LOGO_SIZE_PRESETS[logoSize];
  return { ...merged, logoSize, logoWidth: merged.logoWidth ?? preset.width, logoMargin: merged.logoMargin ?? preset.margin };
}

export function saveBranding(b: SocieteParametres): void {
  saveJSON(LS_BRANDING, b);
}

export function resetBranding(): void {
  saveJSON(LS_BRANDING, DEFAULT_BRANDING);
}

export function getImageUrlForZone(branding: SocieteParametres, zone: MediaZone): string {
  const pairs: Array<[MediaZone | undefined, string | undefined]> = [
    [branding.imageZone1, branding.imageUrl1],
    [branding.imageZone2, branding.imageUrl2],
    [branding.imageZone3, branding.imageUrl3],
  ];
  for (const [z, url] of pairs) {
    if (z === zone && url && url.trim()) return url.trim();
  }
  return '';
}