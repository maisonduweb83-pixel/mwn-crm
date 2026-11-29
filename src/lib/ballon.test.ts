import { describe, it, expect } from 'vitest';
import { calculerBesoinECS, calculerVolumeRecommande, calculerConsommationBallon, simulerBallonThermodynamique } from './ballon';

describe('ballon thermodynamique', () => {
  it('besoin ECS positif', () => {
    const b = calculerBesoinECS({ occupants: 4, sallesBains: 2, douches: 2, baignoires: 1, volumeActuel: 200, emplacement: 'intérieur', temperatureLocal: 18 });
    expect(b).toBeGreaterThan(0);
  });

  it('volume recommandé >= 150 L', () => {
    expect(calculerVolumeRecommande(100)).toBeGreaterThanOrEqual(150);
  });

  it('COP améliore la consommation', () => {
    const a = calculerConsommationBallon(270, 1);
    const b = calculerConsommationBallon(270, 3.2);
    expect(b).toBeLessThan(a);
  });

  it('simule un ballon complet', () => {
    const r = simulerBallonThermodynamique({ occupants: 3, sallesBains: 1, douches: 1, baignoires: 0, volumeActuel: 0, emplacement: 'intérieur', temperatureLocal: 18 });
    expect(r.volumeRecommande).toBeGreaterThanOrEqual(150);
    expect(r.consommationFutureKwh).toBeLessThan(r.consommationActuelleKwh);
    expect(r.economieAnnuelleKwh).toBeGreaterThan(0);
  });
});
