import { loadJSON, saveJSON } from './storage';

export interface TarifSolution {
  id: string;
  label: string;
  categorie: 'pv' | 'pac-air-eau' | 'pac-air-air' | 'ballon' | 'geothermie' | 'solarothermie' | 'autre';
  prixVenteHT: number | null;
  prixAchatHT: number | null;
  tva: number;
  actif: boolean;
  notes: string;
}

export interface TarifsConfig {
  solutions: TarifSolution[];
  pvTiers: { kwc: number; prixHT: number }[];
  updatedAt: number;
}

const LS_TARIFS = 'mdwn.energy.tarifs.v1';

const DEFAULT_TARIFS: TarifsConfig = {
  pvTiers: [
    { kwc: 3, prixHT: 12000 },
    { kwc: 6, prixHT: 18000 },
    { kwc: 9, prixHT: 24000 },
  ],
  solutions: [
    { id: 'pv-3', label: 'Photovoltaïque 3 kWc', categorie: 'pv', prixVenteHT: 12000, prixAchatHT: 8500, tva: 20, actif: true, notes: 'Tarif initial ONNIVA/Maison du Web - à confirmer HT/TTC' },
    { id: 'pv-6', label: 'Photovoltaïque 6 kWc', categorie: 'pv', prixVenteHT: 18000, prixAchatHT: 12500, tva: 20, actif: true, notes: '' },
    { id: 'pv-9', label: 'Photovoltaïque 9 kWc', categorie: 'pv', prixVenteHT: 24000, prixAchatHT: 17000, tva: 20, actif: true, notes: '' },
    { id: 'pac-air-eau', label: 'Pompe à chaleur Air/Eau', categorie: 'pac-air-eau', prixVenteHT: 6900, prixAchatHT: 4500, tva: 20, actif: true, notes: 'Prix indicatif - configurable' },
    { id: 'pac-air-air', label: 'Pompe à chaleur Air/Air', categorie: 'pac-air-air', prixVenteHT: 8900, prixAchatHT: 5800, tva: 20, actif: true, notes: 'Prix indicatif - configurable' },
    { id: 'ballon', label: 'Ballon thermodynamique', categorie: 'ballon', prixVenteHT: 900, prixAchatHT: 600, tva: 20, actif: true, notes: '' },
    { id: 'geothermie', label: 'Géothermie', categorie: 'geothermie', prixVenteHT: null, prixAchatHT: null, tva: 20, actif: true, notes: 'Sur étude technique' },
    { id: 'solarothermie', label: 'Solarothermie', categorie: 'solarothermie', prixVenteHT: null, prixAchatHT: null, tva: 20, actif: true, notes: 'Sur étude technique' },
  ],
  updatedAt: Date.now(),
};

export function loadTarifsConfig(): TarifsConfig {
  const stored = loadJSON<TarifsConfig>(LS_TARIFS, DEFAULT_TARIFS);
  // merge missing default solutions
  const ids = new Set(stored.solutions.map((s) => s.id));
  const merged = [...stored.solutions];
  for (const def of DEFAULT_TARIFS.solutions) if (!ids.has(def.id)) merged.push(def);
  return { ...DEFAULT_TARIFS, ...stored, solutions: merged };
}

export function saveTarifsConfig(cfg: TarifsConfig): void {
  saveJSON(LS_TARIFS, { ...cfg, updatedAt: Date.now() });
}

export function upsertTarifSolution(sol: TarifSolution): void {
  const cfg = loadTarifsConfig();
  const i = cfg.solutions.findIndex((s) => s.id === sol.id);
  if (i >= 0) cfg.solutions[i] = sol; else cfg.solutions.push(sol);
  saveTarifsConfig(cfg);
}

export function removeTarifSolution(id: string): void {
  const cfg = loadTarifsConfig();
  cfg.solutions = cfg.solutions.filter((s) => s.id !== id);
  saveTarifsConfig(cfg);
}

/** Compat: used by existing code */
export const TARIFA_PV_TIERS: { kwc: number; prix: number }[] = DEFAULT_TARIFS.pvTiers.map((t) => ({ kwc: t.kwc, prix: t.prixHT }));

export function getTarifPV(kwc: number): number | null {
  const cfg = loadTarifsConfig();
  const tiers = cfg.pvTiers.filter((t) => t.kwc <= kwc).sort((a, b) => a.kwc - b.kwc);
  const best = tiers[tiers.length - 1];
  if (!best) return null;
  // 12 kWc not in standard tiers -> null unless explicitly configured
  if (kwc === 12 && !cfg.pvTiers.some((t) => t.kwc === 12)) return null;
  return best.prixHT;
}

export function getTarifPAC(solution: string): number | null {
  const cfg = loadTarifsConfig();
  const found = cfg.solutions.find((s) => s.categorie === solution && s.actif);
  return found?.prixVenteHT ?? null;
}

export function getTarifBallon(): number | null {
  const cfg = loadTarifsConfig();
  const found = cfg.solutions.find((s) => s.categorie === 'ballon' && s.actif);
  return found?.prixVenteHT ?? null;
}

export function calculerPrixTTC(prixHT: number, tva: number): number {
  return Math.round(prixHT * (1 + tva / 100) * 100) / 100;
}

export function calculerMargeBrute(prixVente: number, prixAchat: number, coefficient: number): number {
  return Math.round((prixVente - prixAchat) * coefficient * 100) / 100;
}
