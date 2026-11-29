export type LogementType = 'maison' | 'appartement' | 'professionnel';

export type SolutionId =
  | 'pv'
  | 'pac-air-eau'
  | 'pac-air-air'
  | 'ballon'
  | 'geothermie'
  | 'solarothermie'
  | 'complet';

export const SOLUTIONS: { id: SolutionId; label: string }[] = [
  { id: 'pv', label: 'Panneaux solaires' },
  { id: 'pac-air-eau', label: 'Pompe à chaleur Air/Eau' },
  { id: 'pac-air-air', label: 'Pompe à chaleur Air/Air' },
  { id: 'ballon', label: 'Ballon thermodynamique' },
  { id: 'geothermie', label: 'Géothermie' },
  { id: 'solarothermie', label: 'Solarthermie' },
  { id: 'complet', label: 'Projet complet' },
];

export const SOLUTION_LABEL: Record<SolutionId, string> = {
  pv: 'Panneaux solaires',
  'pac-air-eau': 'Pompe à chaleur Air/Eau',
  'pac-air-air': 'Pompe à chaleur Air/Air',
  ballon: 'Ballon thermodynamique',
  geothermie: 'Géothermie',
  solarothermie: 'Solarthermie',
  complet: 'Projet complet',
};

export type SimulationStatut = 'en-cours' | 'enregistrée' | 'proposition-envoyee';

export interface ClientInfo {
  nom: string;
  prenom: string;
  telephone: string;
  email?: string;
  adresse: string;
  codePostal: string;
  ville: string;
}

export interface LogementInfo {
  type: LogementType;
  surface: number;
  occupants: number;
  anneeConstruction: string;
  proprietaire: boolean;
  chauffageActuel: string;
  eauChaudeActuel: string;
}

export type PacVariant = 'air-eau' | 'air-air' | 'hybride';

export interface SolarAnswers {
  orientation: string;
  tilt: number | null;
  ombrage: boolean;
  surfaceM2: number;
  consommationKwh: number | null;
  batterie: boolean;
}

export interface PacAnswers {
  chauffageActuel: string;
  surfaceChauffee: number;
  isolation: string;
  radiateurs: boolean;
  temperatureSouhaitee: number;
  eauChaudeIntegree: boolean;
  nbPieces: number;
  surfacePieces: number;
  nbUnites: number;
  hauteurSousPlafond?: number;
  temperatureExterieureRef?: number;
  emetteur?: 'radiateurs-ht' | 'radiateurs-bt' | 'plancher-chauffant';
}

export interface SimulationResult {
  solution: SolutionId;
  recommandeKwc?: number;
  nbPanneaux?: number;
  surfaceNecessaireM2?: number;
  productionAnnuelleKwh?: number;
  productionMensuelleKwh?: number[];
  autoconsommationPct?: number;
  surplusKwh?: number;
  economieAnneeEuros?: number;
  retourSurInvestissementAns?: number | null;
  coutInstallationEuros?: number | null;
  deperditionsW?: number;
  puissancePacKw?: number;
  temperatureDepart?: number;
  scop?: number;
  consommationPacKwh?: number;
  appointKw?: number;
  coutActuelEuros?: number;
  coutPacEuros?: number;
  investissement?: number | null;
  aidesEstimeesEuros?: number | null;
  resteChargeEuros?: number | null;
  volumeBallon?: number;
  besoinJournalierLitres?: number;
  consommationFutureKwh?: number;
  economieAnnuelleKwh?: number;
  surfaceCaptageM2?: number;
  profondeurForageM?: number | null;
  faisabilite?: string;
  productionSolaireKwh?: number;
  partCouvertPct?: number;
  puissanceThermaleNecessaire?: number;
  puissanceRecommandeeKwc?: number;
  consommationEstimeeKwh?: number;
  economieEstimeeEuros?: number;
  hypotheses: string[];
}

export interface Simulation {
  id: string;
  client: ClientInfo;
  logement: LogementInfo;
  solutions: SolutionId[];
  pacVariant?: PacVariant;
  statut: SimulationStatut;
  etape: number;
  createdAt: number;
  updatedAt: number;
  resultats?: SimulationResult[];
  options: string[];
  /** Isolation multi-tenant / multi-commercial */
  ownerId?: string;
  societeId?: string;
  /** Mapping schéma Supabase réel */
  companyId?: string;
  assignedTo?: string | null;
  createdBy?: string;
  prospectId?: string;
}

export type ProspectStatut =
  | 'nouveau'
  | 'simulation-effectuee'
  | 'a-rappeler'
  | 'rendez-vous'
  | 'devis-envoye'
  | 'negociation'
  | 'signe'
  | 'perdu';

export const PROSPECT_STATUTS: ProspectStatut[] = [
  'nouveau',
  'simulation-effectuee',
  'a-rappeler',
  'rendez-vous',
  'devis-envoye',
  'negociation',
  'signe',
  'perdu',
];

export const PROSPECT_STATUT_LABELS: Record<ProspectStatut, string> = {
  nouveau: 'Nouveau',
  'simulation-effectuee': 'Simulation effectuée',
  'a-rappeler': 'À rappeler',
  'rendez-vous': 'Rendez-vous technique',
  'devis-envoye': 'Devis envoyé',
  negociation: 'En négociation',
  signe: 'Signé',
  perdu: 'Perdu',
};

export interface Prospect {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  commune: string;
  statut: ProspectStatut;
  createdAt: number;
  simulationId?: string;
  /** Isolation multi-tenant / multi-commercial */
  ownerId?: string;
  societeId?: string;
  /** Mapping schéma Supabase réel */
  companyId?: string;
  assignedTo?: string | null;
  createdBy?: string;
  email?: string;
  notes?: string;
  companyName?: string;
}
