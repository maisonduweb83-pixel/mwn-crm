export type IsolationNiveau = 'faible' | 'moyenne' | 'bonne' | 'tres-bonne';
export type EmetteurType = 'radiateurs-ht' | 'radiateurs-bt' | 'plancher-chauffant';
export type ChauffageActuel = 'fioul' | 'gaz' | 'bois' | 'electricite' | 'pac' | 'autre' | '';

export interface ThermiqueInputs {
  surfaceHabitable: number;
  hauteurSousPlafond?: number;
  anneeConstruction?: string;
  isolation: IsolationNiveau;
  temperatureExterieureRef?: number;
  temperatureInterieure: number;
  emetteur: EmetteurType;
  occupants: number;
  eauChaudeIntegree?: boolean;
}

export interface DeperditionResult {
  deperditionsW: number;
  puissanceThermiqueKw: number;
  puissancePacKw: number;
  temperatureDepart: number;
  scop: number;
  appointKw: number;
  besoinAnnuelKwh: number;
}

const U_PAR_ISOLATION: Record<IsolationNiveau, number> = {
  'tres-bonne': 0.35,
  bonne: 0.5,
  moyenne: 0.7,
  faible: 1.0,
};

function ajustementAnnee(annee: string | undefined): number {
  const y = parseInt(annee ?? '', 10);
  if (isNaN(y)) return 0.15;
  if (y < 1975) return 0.3;
  if (y < 2000) return 0.15;
  if (y < 2012) return 0.05;
  return 0;
}

export function calculerDeperditions(input: ThermiqueInputs): number {
  const h = input.hauteurSousPlafond ?? 2.5;
  const u = U_PAR_ISOLATION[input.isolation] + ajustementAnnee(input.anneeConstruction);
  const surfaceDep = input.surfaceHabitable * 1.3;
  const ventilation = input.surfaceHabitable * 0.3 * (input.hauteurSousPlafond ?? h);
  const deperditions = u * surfaceDep + ventilation * 0.012; // ventilation ~ 0.012 W/m³K
  return Math.round(deperditions);
}

export function temperatureDepartEmetteur(emetteur: EmetteurType): number {
  switch (emetteur) {
    case 'plancher-chauffant':
      return 35;
    case 'radiateurs-bt':
      return 45;
    case 'radiateurs-ht':
    default:
      return 55;
  }
}

export function calculerScop(temperatureDepart: number, temperatureExterieureRef: number): number {
  let scop = 4.0;
  scop -= ((temperatureDepart - 35) / 10) * 0.3;
  if (temperatureExterieureRef < -10) scop -= 0.3;
  else if (temperatureExterieureRef < -5) scop -= 0.15;
  return Math.max(2.5, Math.min(5.0, Math.round(scop * 100) / 100));
}

export function calculerPuissancePAC(input: ThermiqueInputs): DeperditionResult {
  const deperditionsW = calculerDeperditions(input);
  const tExt = input.temperatureExterieureRef ?? -7;
  const deltaT = input.temperatureInterieure - tExt;
  let puissanceThermiqueKw = (deperditionsW * deltaT) / 1000;
  if (input.eauChaudeIntegree) puissanceThermiqueKw += 3;
  puissanceThermiqueKw = Math.round(puissanceThermiqueKw * 10) / 10;
  const puissancePacKw = Math.ceil(puissanceThermiqueKw * 1.1 * 2) / 2; // marge 10%, pas 0.5 kW
  const temperatureDepart = temperatureDepartEmetteur(input.emetteur);
  const scop = calculerScop(temperatureDepart, tExt);
  const appointKw = tExt < -7 ? Math.round(puissanceThermiqueKw * 0.2 * 10) / 10 : 0;
  const besoinAnnuelKwh = Math.round(puissanceThermiqueKw * 1800);
  return { deperditionsW, puissanceThermiqueKw, puissancePacKw, temperatureDepart, scop, appointKw, besoinAnnuelKwh };
}

export function calculerConsommationPAC(besoinAnnuelKwh: number, scop: number): number {
  if (scop <= 0) return 0;
  return Math.round(besoinAnnuelKwh / scop);
}

const PRIX_ENERGIE: Record<string, number> = {
  fioul: 0.14,
  gaz: 0.12,
  bois: 0.08,
  electricite: 0.25,
  pac: 0.2,
  autre: 0.15,
};

export function calculerEconomiesPAC(besoinAnnuelKwh: number, scop: number, chauffageActuel: string): { coutActuel: number; coutPac: number; economie: number } {
  const prixActuel = PRIX_ENERGIE[chauffageActuel] ?? 0.15;
  const coutActuel = Math.round(besoinAnnuelKwh * prixActuel);
  const consommationPac = calculerConsommationPAC(besoinAnnuelKwh, scop);
  const coutPac = Math.round(consommationPac * 0.25);
  return { coutActuel, coutPac, economie: Math.max(0, coutActuel - coutPac) };
}

export function calculerRentabilitePAC(investissement: number, economieAnnuelle: number): number | null {
  if (!investissement || !economieAnnuelle) return null;
  return Math.round((investissement / economieAnnuelle) * 10) / 10;
}
