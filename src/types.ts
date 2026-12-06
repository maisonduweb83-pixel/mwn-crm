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
  typeLogement?: LogementType;
  proprietaire?: boolean;
  surfaceLogement?: number;
  occupants?: number;
  consommationEnergetique?: number;
  factureMensuelle?: number;
  factureAnnuelle?: number;
  modeChauffage?: string;
  typeInstallationExistante?: string;
  infosComplementaires?: string;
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

export interface ConsentRecord {
  acceptedCGU: boolean;
  acceptedContact: boolean;
  cguVersion: string;
  consentVersion: string;
  consentText: string;
  consentedAt?: number;
  ipAddress?: string;
  userAgent?: string;
  source: 'simulation' | 'prospect' | 'proposition';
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
  /** Mapping schéma cloud */
  companyId?: string;
  assignedTo?: string | null;
  createdBy?: string;
  prospectId?: string;
  /** Brouillon / consentement / traçabilité */
  draft?: boolean;
  consent?: ConsentRecord;
  lastSavedAt?: number;
  /** Aides État */
  souhaiteAidesEtat?: boolean;
  revenuFiscalReference?: number;
  /** Suivi commercial / vente */
  statutVente?: StatutVenteProspect;
  dateRappelVente?: string;
  rappelVenteAt?: string; // ISO datetime
  canalSuivi?: 'telephone' | 'visite';
  noteVente?: string;
  /** Coordonnées GPS & géocodage */
  lat?: number | null;
  lng?: number | null;
  locationStatus?: 'ok' | 'pending' | 'unavailable';
  /** Dossier média (URLs Storage ou data URL fallback) */
  photos?: string[];
  photoPaths?: string[];
  videos?: string[];
  videoPaths?: string[];
}

export type ProspectStatut =
  | 'nouveau'
  | 'a-contacter'
  | 'contacte'
  | 'qualifie'
  | 'simulation-effectuee'
  | 'a-rappeler'
  | 'rendez-vous'
  | 'devis-envoye'
  | 'negociation'
  | 'gagne'
  | 'signe'
  | 'perdu';

export const PROSPECT_STATUTS: ProspectStatut[] = [
  'nouveau',
  'a-contacter',
  'contacte',
  'qualifie',
  'simulation-effectuee',
  'a-rappeler',
  'rendez-vous',
  'devis-envoye',
  'negociation',
  'gagne',
  'perdu',
];

export const PROSPECT_STATUT_LABELS: Record<ProspectStatut, string> = {
  nouveau: 'Nouveau',
  'a-contacter': 'À contacter',
  contacte: 'Contacté',
  qualifie: 'Qualifié',
  'simulation-effectuee': 'Simulation effectuée',
  'a-rappeler': 'À relancer',
  'rendez-vous': 'Rendez-vous pris',
  'devis-envoye': 'Devis envoyé',
  negociation: 'En négociation',
  gagne: 'Gagné',
  signe: 'Signé', // compat historique
  perdu: 'Perdu',
};

export type StatutVenteProspect = 'acceptee' | 'refusee' | 'en-attente' | 'a-recontacter';
export const STATUT_VENTE_LABELS: Record<StatutVenteProspect, string> = {
  acceptee: 'Vente acceptée',
  refusee: 'Vente refusée',
  'en-attente': 'Vente en attente',
  'a-recontacter': 'À recontacter',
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
  /** Mapping schéma cloud */
  companyId?: string;
  assignedTo?: string | null;
  createdBy?: string;
  email?: string;
  notes?: string;
  companyName?: string;
  adresse?: string;
  codePostal?: string;
  ville?: string;
  lat?: number | null;
  lng?: number | null;
  locationStatus?: 'ok' | 'pending' | 'unavailable';
  consent?: ConsentRecord;
  updatedAt?: number;
  statutVente?: StatutVenteProspect;
  dateRappelVente?: string;
  rappelVenteAt?: string; // ISO datetime
  canalSuivi?: 'telephone' | 'visite';
  noteVente?: string;
}

export type AppointmentStatus = 'programme' | 'confirme' | 'realise' | 'annule' | 'absent' | 'a-reprogrammer';
export type AppointmentSuiviStatut = 'acceptee' | 'refusee' | 'en-attente' | 'a-recontacter';
export type AppointmentCanal = 'telephone' | 'adresse';
export interface Appointment {
  id: string;
  prospectId?: string;
  simulationId?: string;
  clientNom: string;
  commercialId?: string;
  commercialNom?: string;
  date: string; // ISO
  heure?: string;
  adresse?: string;
  telephone?: string;
  type: string;
  canal?: AppointmentCanal;
  objet?: string;
  commentaire?: string;
  resultat?: string;
  statut: AppointmentStatus;
  suiviStatut?: AppointmentSuiviStatut;
  rappelAt?: string; // ISO datetime
  noteSuivi?: string;
  valideDirection?: boolean;
  qualifie?: boolean;
  companyId?: string;
  ownerId?: string;
  createdAt: number;
  updatedAt: number;
}

export type ProposalStatus = 'brouillon' | 'envoyee' | 'en-attente' | 'signee' | 'refusee' | 'modification-demandee';
export interface Proposal {
  id: string;
  simulationId?: string;
  prospectId?: string;
  reference: string;
  status: ProposalStatus;
  totalHT: number;
  totalTVA: number;
  totalTTC: number;
  aidesIndicatives?: number;
  aidesConfirmees?: number;
  resteAChargeIndicatif?: number;
  validUntil?: string;
  sentAt?: number;
  signedAt?: number;
  documentUrl?: string;
  companyId?: string;
  ownerId?: string;
  photos?: string[];
  photoPaths?: string[];
  videos?: string[];
  videoPaths?: string[];
  createdAt: number;
  updatedAt: number;
}

export type SaleStatus = 'brouillon' | 'validee' | 'annulee';
export interface Sale {
  id: string;
  proposalId?: string;
  prospectId?: string;
  simulationId?: string;
  reference: string;
  statut: SaleStatus;
  montantHT: number;
  montantTTC: number;
  equipments: string[];
  clientNom: string;
  commercialId?: string;
  companyId?: string;
  ownerId?: string;
  validatedAt?: number;
  cancelledAt?: number;
  createdAt: number;
  updatedAt: number;
}

export type InvoiceStatus = 'brouillon' | 'emise' | 'envoyee' | 'payee' | 'partiellement-payee' | 'en-retard' | 'annulee';
export type InvoiceType = 'facture' | 'acompte' | 'solde' | 'avoir';
export interface InvoiceLine {
  designation: string;
  quantite: number;
  unite?: string;
  prixUnitaireHT: number;
  tauxTVA?: number; // ex: 20, 10, 5.5
  totalHT?: number;
  totalTVA?: number;
  totalTTC?: number;
}
export interface Invoice {
  id: string;
  saleId?: string;
  proposalId?: string;
  prospectId?: string;
  relatedInvoiceId?: string; // facture d'origine pour avoir/acompte/solde
  commercialId?: string;
  commercialNom?: string;
  type: InvoiceType;
  numero: string;
  statut: InvoiceStatus;
  clientNom?: string;
  clientAdresse?: string;
  clientCodePostal?: string;
  clientVille?: string;
  clientEmail?: string;
  clientTelephone?: string;
  reference?: string;
  lignes?: InvoiceLine[];
  acompteVerse?: number;
  montantHT: number;
  montantTVA: number;
  montantTTC: number;
  echeance?: string;
  issuedAt?: number;
  paidAt?: number;
  companyId?: string;
  ownerId?: string;
  createdAt: number;
  updatedAt: number;
}

export type PaymentMethod = 'virement' | 'carte' | 'cheque' | 'especes' | 'prelevement' | 'autre';
export interface Payment {
  id: string;
  saleId?: string;
  invoiceId?: string;
  prospectId?: string;
  simulationId?: string;
  clientNom?: string;
  commercialId?: string;
  commercialNom?: string;
  montant: number;
  datePaiement: string; // ISO date YYYY-MM-DD
  moyenPaiement: PaymentMethod;
  reference?: string;
  commentaire?: string;
  remboursement?: boolean;
  companyId?: string;
  ownerId?: string;
  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}
