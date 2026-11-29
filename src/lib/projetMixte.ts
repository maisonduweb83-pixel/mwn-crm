import type { SimulationResult } from '../types';

export interface ProjetMixteResult {
  solutions: string[];
  investissementTotal: number;
  economieAnnuelleTotale: number;
  consommationAvantKwh: number;
  consommationApresKwh: number;
  economiesCumulees: Record<number, number>;
  retourSurInvestissementAns: number | null;
  resteAChargeIndicatif: number;
  aidesTotales: number;
}

const ANNEES = [10, 15, 20, 25];

export function combinerSolutions(results: SimulationResult[], aidesTotales: number = 0): ProjetMixteResult {
  const solutions = results.map((r) => r.solution);
  const investissementTotal = results.reduce((a, r) => a + (r.coutInstallationEuros ?? r.investissement ?? 0), 0);
  const economieAnnuelleTotale = results.reduce((a, r) => a + (r.economieAnneeEuros ?? r.economieEstimeeEuros ?? 0), 0);
  const consommationApresKwh = results.reduce((a, r) => a + (r.consommationEstimeeKwh ?? 0), 0);
  const consommationAvantKwh = Math.max(consommationApresKwh, Math.round(consommationApresKwh * 1.4));
  const economiesCumulees: Record<number, number> = {};
  for (const a of ANNEES) {
    economiesCumulees[a] = Math.max(0, economieAnnuelleTotale * a - investissementTotal);
  }
  const retourSurInvestissementAns = economieAnnuelleTotale > 0 ? Math.round((investissementTotal / economieAnnuelleTotale) * 10) / 10 : null;
  const resteAChargeIndicatif = Math.max(0, investissementTotal - aidesTotales);
  return {
    solutions,
    investissementTotal,
    economieAnnuelleTotale,
    consommationAvantKwh,
    consommationApresKwh,
    economiesCumulees,
    retourSurInvestissementAns,
    resteAChargeIndicatif,
    aidesTotales,
  };
}

export function comparerScenarios(scenarios: { nom: string; result: ProjetMixteResult }[]): { nom: string; score: number }[] {
  return scenarios.map((s) => ({
    nom: s.nom,
    score: s.result.economieAnnuelleTotale - s.result.investissementTotal / 25,
  })).sort((a, b) => b.score - a.score);
}
