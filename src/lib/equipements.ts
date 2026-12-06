import { loadJSON, saveJSON } from './storage';

export type CategorieEquipement = 'pv' | 'pac-air-eau' | 'pac-air-air' | 'ballon' | 'onduleur' | 'batterie' | 'accessoire';

export interface Equipement {
  id: string;
  categorie: CategorieEquipement;
  fabricant: string;
  modele: string;
  caracteristiques: Record<string, string | number>;
  prixAchat: number;
  prixVente: number;
  fournisseur: string;
  actif?: boolean;
  aVendre?: boolean;
  createdAt: number;
}

const LS_EQ = 'mdwn.energy.equipements.v1';

function loadData(): Equipement[] {
  return loadJSON<Equipement[]>(LS_EQ, []);
}

function saveData(list: Equipement[]): void {
  saveJSON(LS_EQ, list);
}

function genId(): string {
  return 'eq_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function ensureDemoEquipements(): void {
  const list = loadData();
  if (list.length > 0) return;
  const demo: Equipement[] = [
    { id: genId(), categorie: 'pac-air-eau', fabricant: 'Daikin', modele: 'Altherma 3 H HT 8 kW', caracteristiques: { puissance: 8, cop: 4.5, scop: 4.2, niveauSonore: 48, garantie: 5 }, prixAchat: 3200, prixVente: 4900, fournisseur: 'Daikin France', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'pac-air-eau', fabricant: 'Atlantic', modele: 'Alfea Extensa 10 kW', caracteristiques: { puissance: 10, cop: 4.3, scop: 4.0, niveauSonore: 52, garantie: 5 }, prixAchat: 2800, prixVente: 4300, fournisseur: 'Atlantic', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'pac-air-air', fabricant: 'Mitsubishi', modele: 'MSZ-AP 3.5 kW', caracteristiques: { puissance: 3.5, cop: 4.8, scop: 4.5, niveauSonore: 21, garantie: 3 }, prixAchat: 650, prixVente: 1100, fournisseur: 'Mitsubishi Electric', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'ballon', fabricant: 'Atlantic', modele: 'Explorer 270 L', caracteristiques: { volume: 270, cop: 3.2, garantie: 5 }, prixAchat: 1400, prixVente: 2200, fournisseur: 'Atlantic', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'pv', fabricant: 'Longi', modele: 'Hi-MO 6 450 W', caracteristiques: { puissance: 450, rendement: 22.3, garantie: 25 }, prixAchat: 110, prixVente: 180, fournisseur: 'Longi', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'onduleur', fabricant: 'Huawei', modele: 'SUN2000-6KTL', caracteristiques: { puissance: 6, rendement: 98.4, garantie: 10 }, prixAchat: 900, prixVente: 1400, fournisseur: 'Huawei', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'batterie', fabricant: 'Huawei', modele: 'LUNA2000 10 kWh', caracteristiques: { capacite: 10, garantie: 10 }, prixAchat: 4500, prixVente: 6500, fournisseur: 'Huawei', actif: true, aVendre: true, createdAt: Date.now() },
    { id: genId(), categorie: 'accessoire', fabricant: 'Générique', modele: 'Gestionnaire énergie', caracteristiques: { garantie: 2 }, prixAchat: 180, prixVente: 350, fournisseur: 'Divers', actif: true, aVendre: true, createdAt: Date.now() },
  ];
  saveData(demo);
}

export function fetchEquipements(): Equipement[] {
  return loadData().map((e) => ({ ...e, actif: e.actif ?? true, aVendre: e.aVendre ?? true }));
}

export function fetchEquipementsByCategorie(cat: CategorieEquipement): Equipement[] {
  return fetchEquipements().filter((e) => e.categorie === cat);
}

export function persistEquipement(e: Equipement): void {
  const list = loadData();
  const i = list.findIndex((x) => x.id === e.id);
  if (i >= 0) list[i] = e; else list.unshift(e);
  saveData(list);
  if (!loadData().some((item) => item.id === e.id)) {
    throw new Error("L'équipement n'a pas pu être enregistré.");
  }
}

export function deleteEquipement(id: string): void {
  saveData(loadData().filter((e) => e.id !== id));
  if (loadData().some((item) => item.id === id)) {
    throw new Error("L'équipement n'a pas pu être supprimé.");
  }
}

export function formatCaracteristiques(caracteristiques: Record<string, string | number>): string {
  return Object.entries(caracteristiques).map(([key, value]) => `${key}: ${value}`).join('\n');
}

export function parseCaracteristiques(value: string): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const [index, line] of lines.entries()) {
    const separator = line.indexOf(':');
    const key = separator < 0 ? '' : line.slice(0, separator).trim();
    const rawValue = separator < 0 ? '' : line.slice(separator + 1).trim();
    if (!key || !rawValue) {
      throw new Error(`Ligne ${index + 1} : indiquez une caractéristique sous la forme « Nom : valeur ».`);
    }
    if (Object.prototype.hasOwnProperty.call(result, key)) {
      throw new Error(`La caractéristique « ${key} » est indiquée plusieurs fois.`);
    }
    const numericValue = Number(rawValue.replace(',', '.'));
    result[key] = rawValue !== '' && Number.isFinite(numericValue) ? numericValue : rawValue;
  }
  return result;
}

export function searchEquipements(query: string): Equipement[] {
  const q = query.trim().toLowerCase();
  if (!q) return fetchEquipements();
  return fetchEquipements().filter((e) =>
    e.fabricant.toLowerCase().includes(q) || e.modele.toLowerCase().includes(q) || e.fournisseur.toLowerCase().includes(q),
  );
}

export function calculerMargeEquipement(e: Equipement): number {
  return Math.round((e.prixVente - e.prixAchat) * 100) / 100;
}

export function calculerTauxMarge(e: Equipement): number {
  if (e.prixVente <= 0) return 0;
  return Math.round(((e.prixVente - e.prixAchat) / e.prixVente) * 1000) / 10;
}

export const CATEGORIE_LABELS: Record<CategorieEquipement, string> = {
  pv: 'Panneaux solaires',
  'pac-air-eau': 'PAC Air/Eau',
  'pac-air-air': 'PAC Air/Air',
  ballon: 'Ballons thermodynamiques',
  onduleur: 'Onduleurs',
  batterie: 'Batteries',
  accessoire: 'Accessoires',
};
