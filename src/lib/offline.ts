import { loadJSON, saveJSON } from './storage';
import type { Simulation } from '../types';

const LS_DRAFTS = 'mdwn.energy.drafts.v1';
const LS_PENDING = 'mdwn.energy.pending.v1';

export interface Draft {
  id: string;
  sim: Simulation;
  savedAt: number;
}

export function saveDraft(sim: Simulation): Draft {
  const drafts = loadJSON<Draft[]>(LS_DRAFTS, []);
  const existing = drafts.findIndex((d) => d.id === sim.id);
  const draft: Draft = { id: sim.id, sim, savedAt: Date.now() };
  if (existing >= 0) drafts[existing] = draft; else drafts.unshift(draft);
  saveJSON(LS_DRAFTS, drafts);
  return draft;
}

export function loadDrafts(): Draft[] {
  return loadJSON<Draft[]>(LS_DRAFTS, []);
}

export function deleteDraft(id: string): void {
  saveJSON(LS_DRAFTS, loadDrafts().filter((d) => d.id !== id));
}

export function hasDraft(id: string): boolean {
  return loadDrafts().some((d) => d.id === id);
}

// Pending sync queue
export interface PendingOp {
  type: 'simulation' | 'prospect';
  id: string;
  queuedAt: number;
}

export function enqueuePending(op: PendingOp): void {
  const list = loadJSON<PendingOp[]>(LS_PENDING, []);
  if (!list.some((o) => o.type === op.type && o.id === op.id)) list.push(op);
  saveJSON(LS_PENDING, list);
}

export function getPending(): PendingOp[] {
  return loadJSON<PendingOp[]>(LS_PENDING, []);
}

export function clearPending(): void {
  saveJSON(LS_PENDING, []);
}

export function dequeuePending(type: PendingOp['type'], id: string): void {
  saveJSON(LS_PENDING, getPending().filter((o) => !(o.type === type && o.id === id)));
}

// Conflict resolution: keep the version with the latest updatedAt
export function resolveConflict<T extends { updatedAt?: number }>(local: T, remote: T): T {
  const lu = local.updatedAt ?? 0;
  const ru = remote.updatedAt ?? 0;
  return lu >= ru ? local : remote;
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}
