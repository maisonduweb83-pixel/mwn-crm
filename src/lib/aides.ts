import { loadJSON, saveJSON } from './storage';

export interface AideIndicative {
  id: string;
  type: string;
  libelle: string;
  montant: number;
  version: string;
  active: boolean;
  conditions: string;
  createdAt: number;
}

const LS_AIDES = 'mdwn.energy.aides.v1';

const DEFAULT_AIDES: Omit<AideIndicative, 'id' | 'createdAt'>[] = [
  { type: 'mapr', libelle: 'MaPrimeRénov', montant: 2500, version: '2026-1', active: true, conditions: 'Propriétaire occupant, logement > 15 ans, résidence principale.' },
  { type: 'cee', libelle: 'Certificats d’Économies d’Énergie', montant: 1800, version: '2026-1', active: true, conditions: 'Travaux éligibles, entreprise RGE.' },
  { type: 'ecopTZ', libelle: 'Éco-PTZ', montant: 6000, version: '2026-1', active: true, conditions: 'Sans condition de ressources, logement > 2 ans.' },
  { type: 'tvra', libelle: 'TVA réduite', montant: 2000, version: '2026-1', active: true, conditions: 'Logement > 2 ans, taux 5,5 %.' },
];

function genId(): string {
  return 'aide_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function loadData(): AideIndicative[] {
  const list = loadJSON<AideIndicative[]>(LS_AIDES, []);
  if (list.length === 0) {
    const seeded = DEFAULT_AIDES.map((a) => ({ ...a, id: genId(), createdAt: Date.now() }));
    saveJSON(LS_AIDES, seeded);
    return seeded;
  }
  return list;
}

function saveData(list: AideIndicative[]): void {
  saveJSON(LS_AIDES, list);
}

export function fetchAides(): AideIndicative[] {
  return loadData();
}

export function fetchAidesActives(): AideIndicative[] {
  return loadData().filter((a) => a.active);
}

export function persistAide(a: AideIndicative): void {
  const list = loadData();
  const i = list.findIndex((x) => x.id === a.id);
  if (i >= 0) list[i] = a; else list.unshift(a);
  saveData(list);
}

export function deleteAide(id: string): void {
  saveData(loadData().filter((a) => a.id !== id));
}

export function getAide(type: string): AideIndicative | undefined {
  return loadData().find((a) => a.type === type);
}

export type Eligibilite = 'eligible' | 'a-verifier' | 'non-eligible';

export interface ContexteAide {
  proprietaire: boolean;
  residencePrincipale: boolean;
  ancienneteLogement: number;
  rfr?: number;
  occupants?: number;
}

export function calculerEligibilite(aide: AideIndicative, ctx: ContexteAide): Eligibilite {
  if (!aide.active) return 'non-eligible';
  if (aide.type === 'mapr') {
    if (!ctx.proprietaire) return 'non-eligible';
    if (!ctx.residencePrincipale) return 'non-eligible';
    if (ctx.ancienneteLogement < 15) return 'non-eligible';
    if (ctx.rfr == null) return 'a-verifier';
    return 'eligible';
  }
  if (aide.type === 'ecopTZ') {
    if (ctx.ancienneteLogement < 2) return 'non-eligible';
    return 'eligible';
  }
  if (aide.type === 'tvra') {
    if (ctx.ancienneteLogement < 2) return 'non-eligible';
    return 'eligible';
  }
  return 'a-verifier';
}

export function calculerAide(type: string, _contexte: Record<string, number | string> = {}): number | null {
  const aide = getAide(type);
  if (!aide || !aide.active) return null;
  return aide.montant;
}

export function aidesTotalesIndicatives(): number {
  return fetchAidesActives().reduce((a, x) => a + x.montant, 0);
}

// Back-compat: expose AIDES array
export const AIDES: AideIndicative[] = fetchAides();
export const AIDES_LEGACY = AIDES;


export interface AidesContext {
  souhaiteAidesEtat?: boolean;
  revenuFiscalReference?: number;
  proprietaire?: boolean;
  residencePrincipale?: boolean;
  ancienneteLogement?: number;
}

export function calculerAidesPossibles(ctx: AidesContext): { total: number; aides: Array<{ id: string; libelle: string; montant: number; eligibilite: Eligibilite; conditions: string }> } {
  if (ctx.souhaiteAidesEtat === false) return { total: 0, aides: [] };
  const list = fetchAidesActives();
  const annee = ctx.ancienneteLogement ?? 20;
  const base: ContexteAide = {
    proprietaire: ctx.proprietaire ?? true,
    residencePrincipale: ctx.residencePrincipale ?? true,
    ancienneteLogement: annee,
    rfr: ctx.revenuFiscalReference,
  };
  const aides = list.map((a) => {
    const elig = calculerEligibilite(a, base);
    const montant = elig === 'non-eligible' ? 0 : a.montant;
    return { id: a.id, libelle: a.libelle, montant, eligibilite: elig, conditions: a.conditions };
  });
  return { total: aides.reduce((acc, a) => acc + a.montant, 0), aides };
}
