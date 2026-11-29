import { describe, it, expect } from 'vitest';
import { calculerGeothermie } from './geothermie';
import { calculerSolarothermie } from './solarothermie';

describe('géothermie', () => {
  it('calcule une surface de captage', () => {
    const r = calculerGeothermie({ surfaceHabitable: 120, surfaceTerrain: 500, natureTerrain: 'argileux', besoinThermiqueKw: 8, typeCaptage: 'horizontal', accesChantier: true });
    expect(r.surfaceCaptageM2).toBeGreaterThan(0);
    expect(r.demandeEtudeTechnique).toBe(true);
  });

  it('terrain insuffisant → contrainte', () => {
    const r = calculerGeothermie({ surfaceHabitable: 120, surfaceTerrain: 10, natureTerrain: 'argileux', besoinThermiqueKw: 8, typeCaptage: 'horizontal', accesChantier: true });
    expect(r.faisabilite).toBe('contrainte');
  });
});

describe('solarothermie', () => {
  it('calcule une production solaire', () => {
    const r = calculerSolarothermie({ occupants: 4, besoinECSLitres: 200, surfaceToiture: 10, orientation: 'Sud', inclinaison: 30, besoinChauffageKwh: 0, stockage: 300, systemeComplementaire: 'PAC' });
    expect(r.productionSolaireKwh).toBeGreaterThan(0);
    expect(r.partCouvertPct).toBeGreaterThanOrEqual(0);
  });

  it('orientation nord réduit la production', () => {
    const sud = calculerSolarothermie({ occupants: 4, besoinECSLitres: 200, surfaceToiture: 10, orientation: 'Sud', inclinaison: 30, besoinChauffageKwh: 0, stockage: 300, systemeComplementaire: 'PAC' });
    const nord = calculerSolarothermie({ occupants: 4, besoinECSLitres: 200, surfaceToiture: 10, orientation: 'Nord', inclinaison: 30, besoinChauffageKwh: 0, stockage: 300, systemeComplementaire: 'PAC' });
    expect(nord.productionSolaireKwh).toBeLessThan(sud.productionSolaireKwh);
  });
});
