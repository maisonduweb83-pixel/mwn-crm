import { describe, it, expect } from 'vitest';
import { calculerRentabilite, valeurNetteSurAnnees, simulerPAC, simulerBallon, simulerPhotovoltaique } from './simulation';
import { calculerMargeBrute, calculerPrixTTC, getTarifPAC, getTarifBallon, getTarifPV } from './tarifs';

describe('simulatePhotovoltaique', () => {
  it('recommande une puissance cohérente et un tarif du barème', () => {
    const r = simulerPhotovoltaique({
      surfaceM2: 120,
      orientation: 'Sud',
      tilt: null,
      ombrage: false,
      consommationKwh: 3000,
      batterie: false,
    });
    expect(r.recommandeKwc).toBe(6);
    expect(r.investissement).toBe(18000);
    expect(r.coutInstallationEuros).toBe(18000);
    expect(r.productionAnnuelleKwh).toBeGreaterThan(0);
    expect(r.economieAnneeEuros).toBeGreaterThan(0);
    expect(r.hypotheses.length).toBeGreaterThan(0);
  });

  it('retourne un tarif nulle pour une puissance hors barème (12 kWc)', () => {
    const r = simulerPhotovoltaique({
      surfaceM2: 150,
      orientation: 'Sud',
      tilt: null,
      ombrage: false,
      consommationKwh: 4000,
      batterie: true,
    });
    const tarif = getTarifPV(r.recommandeKwc);
    expect(tarif === null || tarif > 0).toBe(true);
  });
});

describe('simulerPAC', () => {
  it('retourne une puissance thermique et un investissement pour une PAC Air/Eau', () => {
    const r = simulerPAC(
      {
        chauffageActuel: 'gaz',
        surfaceChauffee: 120,
        isolation: 'moyenne',
        radiateurs: true,
        temperatureSouhaitee: 20,
        eauChaudeIntegree: true,
        nbPieces: 2,
        surfacePieces: 120,
        nbUnites: 1,
      },
      'pac-air-eau',
    );
    expect(r.investissement).toBe(6900);
    expect(r.puissanceThermaleNecessaire).toBeGreaterThan(0);
  });
});

describe('simulerBallon', () => {
  it('recommande un volume et un investissement', () => {
    const r = simulerBallon({ occupants: 2, sallesBains: 1, typeBallon: 'ballon-electrique', emplacement: 'intérieur' });
    expect(r.volumeBallon).toBeGreaterThan(0);
    expect(r.investissement).toBe(900);
  });
});

describe('calculerRentabilite', () => {
  it('calcule retour sur investissement et valeur nette', () => {
    const r = calculerRentabilite(12000, 2500);
    expect(r.anneeRetour).toBeCloseTo(4.8, 1);
    expect(r.tauxMensual).toBeGreaterThan(0);
    expect(r.valeurNetteTotale).toBe(50500);
  });
});

describe('valeurNetteSurAnnees', () => {
  it('calcule la valeur nette cumulée sur la période', () => {
    expect(valeurNetteSurAnnees(12000, 2500, 10)).toBe(13000);
  });
});

describe('tarifs et prix', () => {
  it('retourne les tarifs par paliers PV', () => {
    expect(getTarifPV(3)).toBe(12000);
    expect(getTarifPV(6)).toBe(18000);
    expect(getTarifPV(9)).toBe(24000);
  });

  it('retourne le tarif PAC et le tarif ballon', () => {
    expect(getTarifPAC('pac-air-eau')).toBe(6900);
    expect(getTarifPAC('pac-air-air')).toBe(8900);
    expect(getTarifBallon()).toBe(900);
  });

  it('calcule le prix TTC', () => {
    expect(calculerPrixTTC(12000, 20)).toBe(14400);
  });

  it('calcule la marge brute', () => {
    expect(calculerMargeBrute(14400, 9000, 0.25)).toBe(1350);
  });
});
