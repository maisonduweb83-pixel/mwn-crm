import { fetchProspects, fetchSimulations, persistProspect, persistSimulation } from './db';
import { isPocketBaseConfigured } from './pb';
import { dequeuePending, resolveConflict } from './offline';
import { loadJSON, saveJSON, LS } from './storage';
import type { Prospect, Simulation } from '../types';

export async function syncToCloud(): Promise<{ simulations: number; prospects: number; conflicts: number }> {
  if (!isPocketBaseConfigured) return { simulations: 0, prospects: 0, conflicts: 0 };
  let conflicts = 0;
  const remoteSims = await fetchSimulations();
  const remotePros = await fetchProspects();
  const localSims = loadJSON<Simulation[]>(LS.sims, []);
  const localPros = loadJSON<Prospect[]>(LS.prospects, []);
  const remoteMap = new Map(remoteSims.map((s) => [s.id, s]));
  const localMap = new Map(localSims.map((s) => [s.id, s]));
  const allIds = new Set([...remoteMap.keys(), ...localMap.keys()]);
  const mergedSims: Simulation[] = [];
  for (const id of allIds) {
    const r = remoteMap.get(id);
    const l = localMap.get(id);
    if (r && l) { const winner = resolveConflict(l, r); if (winner !== r) conflicts++; mergedSims.push(winner); }
    else if (r) mergedSims.push(r);
    else if (l) mergedSims.push(l);
  }
  for (const s of mergedSims) {
    try {
      await persistSimulation(s);
      dequeuePending('simulation', s.id);
    } catch (e) {
      console.warn('[MDWN] sync simulation failed:', s.id, e);
    }
  }

  const remoteProsMap = new Map(remotePros.map((p) => [p.id, p]));
  const localProsMap = new Map(localPros.map((p) => [p.id, p]));
  const mergedPros: Prospect[] = [];
  for (const id of new Set([...remoteProsMap.keys(), ...localProsMap.keys()])) {
    const r = remoteProsMap.get(id);
    const l = localProsMap.get(id);
    if (r && l) {
      const winner = resolveConflict(l, r);
      if (winner !== r) conflicts++;
      mergedPros.push(winner);
    } else if (r) mergedPros.push(r);
    else if (l) mergedPros.push(l);
  }
  for (const p of mergedPros) {
    try {
      await persistProspect(p);
      dequeuePending('prospect', p.id);
    } catch (e) {
      console.warn('[MDWN] sync prospect failed:', p.id, e);
    }
  }
  saveJSON(LS.sims, mergedSims);
  saveJSON(LS.prospects, mergedPros);
  return { simulations: mergedSims.length, prospects: mergedPros.length, conflicts };
}

export function isOnline(): boolean { return typeof navigator !== 'undefined' ? navigator.onLine : true; }
