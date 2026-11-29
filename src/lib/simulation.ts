import type { PacAnswers, SimulationResult, SolutionId } from '../types';
import { getTarifBallon, getTarifPAC, getTarifPV } from './tarifs';
import { aidesTotalesIndicatives } from './aides';
import { calculerPuissancePAC, calculerConsommationPAC, calculerEconomiesPAC, type IsolationNiveau } from './thermique';
import { simulerBallonThermodynamique } from './ballon';
import { calculerGeothermie } from './geothermie';
import { calculerSolarothermie } from './solarothermie';

/** Production annuelle moyenne : ~1050 kWh/an par kWc installé (zone moyenne France). */
const PRODUCTION_PER_KWC = 1050;
/** Prix de l'électricité : 0,25 €/kWh (hypothèse commerciale, à valider). */
const PRIX_ELECITE_KWH = 0.25;

/** Barème initial Maison du Web Numérique – tarifs photovoltaïques en € (à confirmer HT/TTC). */
export const PRIX_PV_TIERS: Record<number, number> = {
  3: 12000,
  6: 18000,
  9: 24000,
};

export interface SolarInputs {
  surfaceM2: number;
  orientation: string;
  tilt: number | null;
  ombrage: boolean;
  consommationKwh: number | null;
  batterie: boolean;
}

export interface RentabiliteResult {
  investissement: number;
  economieAnnee: number;
  tauxMensual: number;
  valeurNetteTotale: number;
  anneeRetour: number | null;
}

export function calculerRentabilite(investissement: number, economieAnnee: number): RentabiliteResult {
  const tauxMensual = investissement > 0 ? Math.round((economieAnnee / 12 / investissement) * 10000) / 100 : 0;
  const anneeRetour = investissement > 0 && economieAnnee > 0 ? investissement / economieAnnee : null;
  const valeurNetteTotale = Math.max(0, economieAnnee * 25 - investissement);
  return { investissement, economieAnnee, tauxMensual, valeurNetteTotale, anneeRetour };
}

export function valeurNetteSurAnnees(investissement: number, economieAnnee: number, annee: number): number {
  return Math.max(0, economieAnnee * annee - investissement);
}

export interface SolarResult extends SimulationResult {
  solution: 'pv';
  recommandeKwc: number;
  nbPanneaux: number;
  surfaceNecessaireM2: number;
  productionAnnuelleKwh: number;
  productionMensuelleKwh: number[];
  autoconsommationPct: number;
  surplusKwh: number;
  economieAnneeEuros: number;
  retourSurInvestissementAns: number | null;
  coutInstallationEuros: number | null;
}

export function simulerPhotovoltaique(input: SolarInputs): SolarResult {
  const cons = input.consommationKwh ?? Math.max(900, Math.round(input.surfaceM2 * 16));
  const selfPct = input.ombrage ? 0.7 : 0.85;
  const selfConsumption = input.batterie ? 0.9 : selfPct;
  const kWc = Math.max(3, Math.ceil((cons / PRODUCTION_PER_KWC) / selfConsumption / 3) * 3);

  const nbPanneaux = Math.max(1, Math.ceil(kWc / 0.45));
  const surfaceNecessaireM2 = Math.round(nbPanneaux * 1.8);
  const productionAnnuelleKwh = Math.round(kWc * PRODUCTION_PER_KWC);
  const productionMensuelleKwh = Array.from({ length: 12 }, () => Math.round((kWc * PRODUCTION_PER_KWC) / 12));
  const autoconsommationPct = Math.round(selfConsumption * 100);
  const surplusKwh = Math.max(0, productionAnnuelleKwh - cons * selfConsumption);
  const economieAnneeEuros = Math.round(surplusKwh * PRIX_ELECITE_KWH);
  const investissement = getTarifPV(kWc);
  const coutInstallationEuros = investissement;
  const retourSurInvestissementAns =
    investissement ? Math.round((economieAnneeEuros / investissement) * 10) / 10 : null;

  const hypotheses = [
    `Surface de toiture mobilisée : ${input.surfaceM2} m².`,
    `Orientation : ${input.orientation}.`,
    input.tilt ? `Inclinaison : ${input.tilt}°.` : 'Inclinaison inconnue : hypothèse de toiture plate.',
    input.ombrage ? 'Présence d’ombres : oui — production ajustée.' : 'Présence d’ombres : non.',
    input.batterie ? 'Batterie : souhaitée.' : 'Batterie : non souhaitée.',
    `Consommation estimée : ${cons} kWh/an.`,
    `Production estimée : ${productionAnnuelleKwh} kWh/an (≈ ${kWc} kWc).`,
    'Estimation commerciale — étude technique définitive requise.',
  ];

  const result: SolarResult = {
    solution: 'pv',
    investissement,
    recommandeKwc: kWc,
    nbPanneaux: Math.round(nbPanneaux),
    surfaceNecessaireM2,
    productionAnnuelleKwh,
    productionMensuelleKwh,
    autoconsommationPct,
    surplusKwh,
    economieAnneeEuros,
    retourSurInvestissementAns,
    coutInstallationEuros,
    aidesEstimeesEuros: aidesTotalesIndicatives(),
    hypotheses,
  };
  return result;
}

export function simulerPAC(
  input: PacAnswers,
  solution: 'pac-air-eau' | 'pac-air-air',
): SimulationResult {
  const surface = input.surfaceChauffee > 0 ? input.surfaceChauffee : Math.max(1, input.surfacePieces * input.nbPieces);
  const isolationMap: Record<string, IsolationNiveau> = {
    faible: 'faible',
    moyenne: 'moyenne',
    bonne: 'bonne',
    excellente: 'tres-bonne',
    'tres-bonne': 'tres-bonne',
  };
  const isolation = isolationMap[input.isolation] ?? 'moyenne';
  const emetteur = input.emetteur ?? (input.radiateurs ? 'radiateurs-ht' : 'plancher-chauffant');
  const thermique = calculerPuissancePAC({
    surfaceHabitable: surface,
    hauteurSousPlafond: input.hauteurSousPlafond ?? 2.5,
    anneeConstruction: '',
    isolation,
    temperatureExterieureRef: input.temperatureExterieureRef ?? -7,
    temperatureInterieure: input.temperatureSouhaitee || 20,
    emetteur,
    occupants: 0,
    eauChaudeIntegree: input.eauChaudeIntegree,
  });
  const consommationPac = calculerConsommationPAC(thermique.besoinAnnuelKwh, thermique.scop);
  const { coutActuel, coutPac, economie } = calculerEconomiesPAC(thermique.besoinAnnuelKwh, thermique.scop, input.chauffageActuel);
  const investissement = getTarifPAC(solution) ?? 0;
  const coutInstallationEuros = investissement;

  const hypotheses = [
    `Surface chauffée : ${surface} m².`,
    `Isolation : ${input.isolation || 'non renseignée'}.`,
    input.radiateurs ? 'Émetteur : radiateurs.' : 'Émetteur : plancher chauffant.',
    `Température de confort : ${input.temperatureSouhaitee} °C.`,
    input.eauChaudeIntegree ? 'Eau chaude : intégrée.' : 'Eau chaude : séparée.',
    `Déperditions estimées : ${thermique.deperditionsW} W/K.`,
    `Puissance thermique nécessaire : ${thermique.puissanceThermiqueKw} kW.`,
    `Puissance PAC recommandée : ${thermique.puissancePacKw} kW.`,
    `Température de départ : ${thermique.temperatureDepart} °C.`,
    `SCOP indicatif : ${thermique.scop}.`,
    thermique.appointKw > 0 ? `Appoint électrique indicatif : ${thermique.appointKw} kW.` : 'Pas d’appoint prévu.',
    `Solution : PAC ${solution === 'pac-air-eau' ? 'Air/Eau' : 'Air/Air'}.`,
    'Estimation commerciale — étude technique définitive requise.',
  ];

  return {
    solution: solution as SolutionId,
    investissement,
    puissanceThermaleNecessaire: Math.round(thermique.puissanceThermiqueKw),
    puissanceRecommandeeKwc: thermique.puissancePacKw,
    consommationEstimeeKwh: thermique.besoinAnnuelKwh,
    economieEstimeeEuros: economie,
    coutInstallationEuros,
    aidesEstimeesEuros: aidesTotalesIndicatives(),
    deperditionsW: thermique.deperditionsW,
    puissancePacKw: thermique.puissancePacKw,
    temperatureDepart: thermique.temperatureDepart,
    scop: thermique.scop,
    consommationPacKwh: consommationPac,
    appointKw: thermique.appointKw,
    coutActuelEuros: coutActuel,
    coutPacEuros: coutPac,
    hypotheses,
  };
}

export function simulerGeothermie(input: { surface: number; occupants: number }): SimulationResult {
  const besoinThermiqueKw = Math.max(3, Math.round(input.surface * 0.1));
  const r = calculerGeothermie({
    surfaceHabitable: input.surface,
    surfaceTerrain: input.surface * 4,
    natureTerrain: 'argileux',
    besoinThermiqueKw,
    typeCaptage: 'horizontal',
    accesChantier: true,
  });
  return {
    solution: 'geothermie',
    investissement: null,
    coutInstallationEuros: null,
    puissanceThermaleNecessaire: besoinThermiqueKw,
    surfaceCaptageM2: r.surfaceCaptageM2,
    profondeurForageM: r.profondeurForageM,
    faisabilite: r.faisabilite,
    hypotheses: r.hypotheses,
  };
}

export function simulerSolarothermie(input: { occupants: number; surface: number }): SimulationResult {
  const r = calculerSolarothermie({
    occupants: input.occupants,
    besoinECSLitres: input.occupants * 50,
    surfaceToiture: Math.min(input.surface * 0.3, 10),
    orientation: 'Sud',
    inclinaison: 30,
    besoinChauffageKwh: 0,
    stockage: 300,
    systemeComplementaire: 'PAC',
  });
  return {
    solution: 'solarothermie',
    investissement: null,
    coutInstallationEuros: null,
    productionSolaireKwh: r.productionSolaireKwh,
    partCouvertPct: r.partCouvertPct,
    economieAnnuelleKwh: r.economieAnnuelleKwh,
    hypotheses: r.hypotheses,
  };
}
export function simulerBallon(input: {
  occupants: number;
  sallesBains: number;
  typeBallon: string;
  emplacement: string;
}): SimulationResult {
  const r = simulerBallonThermodynamique({
    occupants: input.occupants,
    sallesBains: input.sallesBains,
    douches: input.sallesBains,
    baignoires: 0,
    volumeActuel: 0,
    emplacement: input.emplacement,
    temperatureLocal: 18,
  });
  const investissement = getTarifBallon();
  const coutInstallationEuros = investissement;

  const hypotheses = [
    `Occupants : ${input.occupants}.`,
    `Besoin journalier ECS : ${r.besoinJournalierLitres} L.`,
    `Volume recommandé : ${r.volumeRecommande} L.`,
    `Consommation actuelle estimée : ${r.consommationActuelleKwh} kWh/an.`,
    `Consommation future estimée : ${r.consommationFutureKwh} kWh/an.`,
    `Économie annuelle : ${r.economieAnnuelleKwh} kWh.`,
    'Estimation commerciale — étude technique définitive requise.',
  ];

  return {
    solution: 'ballon',
    investissement,
    coutInstallationEuros,
    volumeBallon: r.volumeRecommande,
    besoinJournalierLitres: r.besoinJournalierLitres,
    consommationFutureKwh: r.consommationFutureKwh,
    economieAnnuelleKwh: r.economieAnnuelleKwh,
    hypotheses,
  };
}
