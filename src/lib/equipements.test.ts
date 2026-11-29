import { describe, it, expect } from 'vitest';
import { fetchEquipements, fetchEquipementsByCategorie, searchEquipements, calculerMargeEquipement, calculerTauxMarge, CATEGORIE_LABELS } from './equipements';

describe('catalogue équipements', () => {
  it('charge des équipements de démonstration', () => {
    const list = fetchEquipements();
    expect(list.length).toBeGreaterThan(0);
  });

  it('filtre par catégorie', () => {
    const pac = fetchEquipementsByCategorie('pac-air-eau');
    expect(pac.length).toBeGreaterThan(0);
    expect(pac.every((e) => e.categorie === 'pac-air-eau')).toBe(true);
  });

  it('recherche par fabricant/modèle', () => {
    const res = searchEquipements('Daikin');
    expect(res.length).toBeGreaterThan(0);
  });

  it('calcule la marge et le taux de marge', () => {
    const e = fetchEquipements()[0];
    expect(calculerMargeEquipement(e)).toBe(Math.round((e.prixVente - e.prixAchat) * 100) / 100);
    expect(calculerTauxMarge(e)).toBeGreaterThan(0);
  });

  it('labels de catégories définis', () => {
    expect(CATEGORIE_LABELS['pac-air-eau']).toBe('PAC Air/Eau');
  });
});
