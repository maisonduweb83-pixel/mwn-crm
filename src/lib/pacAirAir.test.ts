import { describe, it, expect } from 'vitest';
import { calculerBesoinFrigorifique, calculerPacAirAir, puissanceExterieureKw } from './pacAirAir';

describe('PAC Air/Air', () => {
  const piece = { nom: 'Salon', surface: 30, exposition: 'sud' as const, fenetres: 2, usage: 'sejour' as const };

  it('besoin frigorifique positif et plus élevé au sud', () => {
    const sud = calculerBesoinFrigorifique(piece, 'moyenne');
    const nord = calculerBesoinFrigorifique({ ...piece, exposition: 'nord' }, 'moyenne');
    expect(sud).toBeGreaterThan(0);
    expect(sud).toBeGreaterThan(nord);
  });

  it('meilleure isolation réduit le besoin', () => {
    const faible = calculerBesoinFrigorifique(piece, 'faible');
    const bonne = calculerBesoinFrigorifique(piece, 'bonne');
    expect(bonne).toBeLessThan(faible);
  });

  it('calcule un résultat multi-pièces', () => {
    const res = calculerPacAirAir({
      pieces: [piece, { nom: 'Chambre', surface: 12, exposition: 'nord', fenetres: 1, usage: 'chambre' }],
      isolation: 'moyenne',
      occupants: 3,
    });
    expect(res.pieces.length).toBe(2);
    expect(res.puissanceInterieureTotaleW).toBeGreaterThan(0);
    expect(res.puissanceExterieureW).toBeGreaterThanOrEqual(res.puissanceInterieureTotaleW);
    expect(res.nombreUnitesInterieures).toBe(2);
    expect(puissanceExterieureKw(res)).toBeGreaterThan(0);
  });

  it('puissance extérieure >= somme intérieure', () => {
    const res = calculerPacAirAir({ pieces: [piece], isolation: 'moyenne', occupants: 2 });
    expect(res.puissanceExterieureW).toBeGreaterThanOrEqual(res.puissanceInterieureTotaleW);
  });
});
