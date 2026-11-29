import { fetchProspects, fetchSimulations, persistProspect, persistSimulation } from './db';
import { isSupabaseConfigured } from './supabase';
import { getPending, dequeuePending, resolveConflict } from './offline';
import { loadJSON, saveJSON, LS } from './storage';
import type { Simulation } from '../types';

export async function syncToCloud(): Promise<{ simulations: number; prospects: number; conflicts: number }> {
  if (!isSupabaseConfigured) {
    return { simulations: 0, prospects: 0, conflicts: 0 };
  }
  let conflicts = 0;
  const remoteSims = await fetchSimulations();
  const remotePros = await fetchProspects();

  const localSims = loadJSON<Simulation[]>(LS.sims, []);
  const remoteMap = new Map(remoteSims.map((s) => [s.id, s]));
  const localMap = new Map(localSims.map((s) => [s.id, s]));
  const allIds = new Set([...remoteMap.keys(), ...localMap.keys()]);
  const mergedSims: Simulation[] = [];
  for (const id of allIds) {
    const r = remoteMap.get(id);
    const l = localMap.get(id);
    if (r && l) {
      const winner = resolveConflict(l, r);
      if (winner !== r) conflicts++;
      mergedSims.push(winner);
    } else if (r) {
      mergedSims.push(r);
    } else if (l) {
      mergedSims.push(l);
    }
  }

  for (const s of mergedSims) {
    try { await persistSimulation(s); } catch { /* ignore */ }
  }
  for (const p of remotePros) {
    try { await persistProspect(p); } catch { /* ignore */ }
  }

  for (const op of getPending()) dequeuePending(op.type, op.id);

  // Persist merged locally
  saveJSON(LS.sims, mergedSims);

  return { simulations: mergedSims.length, prospects: remotePros.length, conflicts };
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}
