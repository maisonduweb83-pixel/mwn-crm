import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fetchEquipements, fetchEquipementsByCategorie, searchEquipements, calculerMargeEquipement, calculerTauxMarge, CATEGORIE_LABELS, formatCaracteristiques, parseCaracteristiques, persistEquipement } from './equipements';

describe('catalogue équipements', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('ne présente pas de produits fictifs dans un catalogue vide', () => {
    expect(fetchEquipements()).toEqual([]);
  });

  it('filtre les équipements enregistrés par catégorie', () => {
    persistEquipement({ id: 'pac-1', categorie: 'pac-air-eau', fabricant: 'Test', modele: 'PAC', caracteristiques: {}, prixAchat: 1, prixVente: 2, fournisseur: '', createdAt: 1 });
    expect(fetchEquipementsByCategorie('pac-air-eau').map((item) => item.id)).toEqual(['pac-1']);
    expect(fetchEquipementsByCategorie('pv')).toEqual([]);
  });

  it('recherche par fabricant ou modèle', () => {
    persistEquipement({ id: 'pv-1', categorie: 'pv', fabricant: 'Fabricant', modele: 'Panneau X', caracteristiques: {}, prixAchat: 1, prixVente: 2, fournisseur: '', createdAt: 1 });
    expect(searchEquipements('Fabricant').map((item) => item.id)).toEqual(['pv-1']);
  });

  it('calcule la marge et le taux de marge', () => {
    const e = { id: 'e1', categorie: 'pv' as const, fabricant: 'Test', modele: 'Panneau', caracteristiques: {}, prixAchat: 2, prixVente: 5, fournisseur: '', createdAt: 1 };
    expect(calculerMargeEquipement(e)).toBe(Math.round((e.prixVente - e.prixAchat) * 100) / 100);
    expect(calculerTauxMarge(e)).toBeGreaterThan(0);
  });

  it('convertit les caractéristiques sans format technique et rejette les lignes invalides', () => {
    const text = formatCaracteristiques({ puissance: 8, cop: 4.2, garantie: '10 ans' });
    expect(parseCaracteristiques(text)).toEqual({ puissance: 8, cop: 4.2, garantie: '10 ans' });
    expect(parseCaracteristiques('puissance: 3,5')).toEqual({ puissance: 3.5 });
    expect(() => parseCaracteristiques('puissance')).toThrow('sous la forme');
    expect(() => parseCaracteristiques('puissance: 8\npuissance: 9')).toThrow('plusieurs fois');
  });

  it('signale un échec de sauvegarde au lieu d’afficher un faux succès', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('storage unavailable'); });
    expect(() => persistEquipement({ id: 'e1', categorie: 'pv', fabricant: 'Test', modele: 'Panneau', caracteristiques: {}, prixAchat: 1, prixVente: 2, fournisseur: '', createdAt: 1 })).toThrow("n'a pas pu être enregistré");
  });

  it('labels de catégories définis', () => {
    expect(CATEGORIE_LABELS['pac-air-eau']).toBe('PAC Air/Eau');
  });
});
