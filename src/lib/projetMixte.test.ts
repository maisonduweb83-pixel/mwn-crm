import { describe, it, expect } from 'vitest';
import { combinerSolutions, comparerScenarios } from './projetMixte';
import type { SimulationResult } from '../types';

describe('projet mixte', () => {
  const results: SimulationResult[] = [
    { solution: 'pv', coutInstallationEuros: 12000, economieAnneeEuros: 1200, consommationEstimeeKwh: 3000, hypotheses: [] },
    { solution: 'ballon', coutInstallationEuros: 900, economieEstimeeEuros: 300, consommationEstimeeKwh: 1000, hypotheses: [] },
  ];

  it('additionne les investissements', () => {
    const r = combinerSolutions(results, 2500);
    expect(r.investissementTotal).toBe(12900);
  });

  it('additionne les économies', () => {
    const r = combinerSolutions(results, 2500);
    expect(r.economieAnnuelleTotale).toBe(1500);
  });

  it('calcule le reste à charge', () => {
    const r = combinerSolutions(results, 2500);
    expect(r.resteAChargeIndicatif).toBe(10400);
  });

  it('calcule les économies cumulées sur 10/15/20/25 ans', () => {
    const r = combinerSolutions(results, 2500);
    expect(r.economiesCumulees[10]).toBe(15000 - 12900);
    expect(r.economiesCumulees[25]).toBe(37500 - 12900);
  });

  it('calcule un ROI', () => {
    const r = combinerSolutions(results, 2500);
    expect(r.retourSurInvestissementAns).toBeCloseTo(8.6, 1);
  });

  it('compare des scénarios', () => {
    const a = combinerSolutions(results, 2500);
    const b = combinerSolutions([results[0]], 0);
    const cmp = comparerScenarios([{ nom: 'Mixte', result: a }, { nom: 'PV seul', result: b }]);
    expect(cmp.length).toBe(2);
  });
});
