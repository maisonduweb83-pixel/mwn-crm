import { describe, it, expect } from 'vitest';
import { AIDES, getAide, calculerAide, calculerEligibilite, fetchAides, persistAide, deleteAide } from './aides';

describe('aides', () => {
  it('expose les aides indicatives (MaPrimeRénov, CEE, Éco-PTZ, TVA réduite)', () => {
    expect(AIDES.length).toBe(4);
    expect(AIDES.every((a) => a.active)).toBe(true);
    expect(AIDES.every((a) => a.version.startsWith('2026'))).toBe(true);
  });

  it('getAide retrouve une aide par type', () => {
    const aide = getAide('mapr');
    expect(aide?.libelle).toBe('MaPrimeRénov');
    expect(aide?.montant).toBeGreaterThan(0);
    expect(getAide('inconnue')).toBeUndefined();
  });

  it('calculerAide renvoie le montant pour une aide active', () => {
    expect(calculerAide('mapr', {})).toBe(2500);
    expect(calculerAide('cee', {})).toBe(1800);
    expect(calculerAide('ecopTZ', {})).toBe(6000);
    expect(calculerAide('tvra', {})).toBe(2000);
  });

  it('calculerAide renvoie null pour une aide inconnue ou inactive', () => {
    expect(calculerAide('inconnue', {})).toBeNull();
  });

  it('le montant des aides réduit le reste à charge', () => {
    const investissement = 18000;
    const aide = calculerAide('mapr', {}) ?? 0;
    expect(Math.max(0, investissement - aide)).toBeLessThan(investissement);
  });

  it('éligibilité MaPrimeRénov : propriétaire + résidence principale + ancienneté', () => {
    const aide = getAide('mapr')!;
    expect(calculerEligibilite(aide, { proprietaire: true, residencePrincipale: true, ancienneteLogement: 20, rfr: 30000 })).toBe('eligible');
    expect(calculerEligibilite(aide, { proprietaire: false, residencePrincipale: true, ancienneteLogement: 20 })).toBe('non-eligible');
    expect(calculerEligibilite(aide, { proprietaire: true, residencePrincipale: true, ancienneteLogement: 5 })).toBe('non-eligible');
  });

  it('CRUD aide', () => {
    const before = fetchAides().length;
    const aide = { id: '', type: 'test', libelle: 'Test aide', montant: 100, version: '2026-1', active: true, conditions: '', createdAt: Date.now() };
    persistAide(aide);
    expect(fetchAides().length).toBe(before + 1);
    const created = fetchAides().find((a) => a.libelle === 'Test aide')!;
    deleteAide(created.id);
    expect(fetchAides().length).toBe(before);
  });
});

