import { describe, it, expect } from 'vitest';
import { calculerDeperditions, calculerPuissancePAC, calculerScop, calculerConsommationPAC, calculerEconomiesPAC, temperatureDepartEmetteur } from './thermique';

describe('thermique PAC', () => {
  it('calcule des déperditions positives', () => {
    const d = calculerDeperditions({ surfaceHabitable: 120, isolation: 'moyenne', temperatureInterieure: 20, emetteur: 'radiateurs-ht', occupants: 4 });
    expect(d).toBeGreaterThan(0);
  });

  it('une meilleure isolation réduit les déperditions', () => {
    const faible = calculerDeperditions({ surfaceHabitable: 120, isolation: 'faible', temperatureInterieure: 20, emetteur: 'radiateurs-ht', occupants: 4 });
    const bonne = calculerDeperditions({ surfaceHabitable: 120, isolation: 'tres-bonne', temperatureInterieure: 20, emetteur: 'radiateurs-ht', occupants: 4 });
    expect(bonne).toBeLessThan(faible);
  });

  it('calcule une puissance PAC cohérente', () => {
    const r = calculerPuissancePAC({ surfaceHabitable: 120, isolation: 'moyenne', temperatureInterieure: 20, emetteur: 'radiateurs-ht', occupants: 4, eauChaudeIntegree: true });
    expect(r.puissanceThermiqueKw).toBeGreaterThan(0);
    expect(r.puissancePacKw).toBeGreaterThanOrEqual(r.puissanceThermiqueKw);
    expect(r.deperditionsW).toBeGreaterThan(0);
    expect(r.besoinAnnuelKwh).toBeGreaterThan(0);
  });

  it('température de départ selon émetteur', () => {
    expect(temperatureDepartEmetteur('plancher-chauffant')).toBe(35);
    expect(temperatureDepartEmetteur('radiateurs-bt')).toBe(45);
    expect(temperatureDepartEmetteur('radiateurs-ht')).toBe(55);
  });

  it('SCOP plus élevé avec plancher chauffant', () => {
    const ht = calculerScop(55, -7);
    const pc = calculerScop(35, -7);
    expect(pc).toBeGreaterThan(ht);
  });

  it('consommation PAC = besoin / SCOP', () => {
    expect(calculerConsommationPAC(10000, 3.5)).toBe(Math.round(10000 / 3.5));
  });

  it('économies positives vs chauffage fioul', () => {
    const e = calculerEconomiesPAC(10000, 3.5, 'fioul');
    expect(e.economie).toBeGreaterThan(0);
    expect(e.coutActuel).toBeGreaterThan(e.coutPac);
  });
});
