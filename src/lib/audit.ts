import { loadJSON, saveJSON } from './storage';

export interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  action: string;
  entity: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  createdAt: number;
}

const LS_AUDIT = 'mdwn.energy.audit.v1';

function loadData(): AuditLog[] {
  return loadJSON<AuditLog[]>(LS_AUDIT, []);
}

function saveData(list: AuditLog[]): void {
  saveJSON(LS_AUDIT, list);
}

function genId(): string {
  return 'log_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function logAction(params: Omit<AuditLog, 'id' | 'createdAt'>): AuditLog {
  const entry: AuditLog = { ...params, id: genId(), createdAt: Date.now() };
  const list = loadData();
  list.unshift(entry);
  if (list.length > 500) list.length = 500; // cap
  saveData(list);
  return entry;
}

export function fetchAuditLogs(limit = 100): AuditLog[] {
  return loadData().slice(0, limit);
}

export function clearAuditLogs(): void {
  saveData([]);
}

// Tariff versioning
export interface TarifVersion {
  id: string;
  version: number;
  auteur: string;
  date: number;
  snapshot: Record<string, unknown>;
  note: string;
}

const LS_TARIF_VERSIONS = 'mdwn.energy.tarifversions.v1';

export function saveTarifVersion(auteur: string, snapshot: Record<string, unknown>, note: string): TarifVersion {
  const list = loadJSON<TarifVersion[]>(LS_TARIF_VERSIONS, []);
  const v: TarifVersion = { id: genId(), version: list.length + 1, auteur, date: Date.now(), snapshot, note };
  list.unshift(v);
  saveJSON(LS_TARIF_VERSIONS, list);
  return v;
}

export function fetchTarifVersions(): TarifVersion[] {
  return loadJSON<TarifVersion[]>(LS_TARIF_VERSIONS, []);
}
