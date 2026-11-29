import { loadJSON, saveJSON } from './storage';

export type StatutPassage = 'sans-reponse' | 'interesse' | 'rendez-vous' | 'refus' | 'deja-equipe';

export interface Passage {
  id: string;
  commercialId: string;
  commercialNom: string;
  lat: number;
  lng: number;
  adresse: string;
  statut: StatutPassage;
  note: string;
  photo: string; // base64 data URL
  createdAt: number;
}

const LS_PASSAGES = 'mdwn.energy.passages.v1';

export function fetchPassages(): Passage[] {
  return loadJSON<Passage[]>(LS_PASSAGES, []);
}

export function persistPassage(p: Passage): void {
  const list = fetchPassages();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p; else list.unshift(p);
  saveJSON(LS_PASSAGES, list);
}

export function deletePassage(id: string): void {
  saveJSON(LS_PASSAGES, fetchPassages().filter((p) => p.id !== id));
}

export function passagesParStatut(): Record<StatutPassage, number> {
  const counts: Record<StatutPassage, number> = { 'sans-reponse': 0, interesse: 0, 'rendez-vous': 0, refus: 0, 'deja-equipe': 0 };
  for (const p of fetchPassages()) counts[p.statut]++;
  return counts;
}

export function passagesParCommercial(): { nom: string; count: number }[] {
  const map = new Map<string, number>();
  for (const p of fetchPassages()) map.set(p.commercialNom, (map.get(p.commercialNom) ?? 0) + 1);
  return Array.from(map.entries()).map(([nom, count]) => ({ nom, count }));
}

export const STATUT_LABELS: Record<StatutPassage, string> = {
  'sans-reponse': 'Sans réponse',
  interesse: 'Intéressé',
  'rendez-vous': 'Rendez-vous',
  refus: 'Refus',
  'deja-equipe': 'Déjà équipé',
};

export const STATUT_COLORS: Record<StatutPassage, string> = {
  'sans-reponse': '#94a3b8',
  interesse: '#22c55e',
  'rendez-vous': '#3b82f6',
  refus: '#ef4444',
  'deja-equipe': '#a855f7',
};
