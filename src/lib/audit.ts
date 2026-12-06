import { pb, isPocketBaseConfigured, getCurrentCompanyId, pbList } from './pb';
import { genId, loadJSON, saveJSON, LS } from './storage';

export type AuditAction = string;
export interface AuditLog {
  id: string;
  timestamp: number;
  createdAt: number;
  userId: string;
  userEmail: string;
  userRole?: string;
  action: AuditAction;
  entity: string;
  entityId?: string;
  result?: 'success' | 'failure';
  metadata?: Record<string, unknown>;
  companyId?: string;
}
const LS_TARIF_VERSIONS = 'mdwn.energy.tarif_versions.v1';

export function logAction(log: Omit<AuditLog, 'id' | 'timestamp' | 'createdAt'>): AuditLog {
  const now = Date.now();
  const companyId = log.companyId ?? getCurrentCompanyId() ?? undefined;
  const entry: AuditLog = { ...log, companyId, id: genId(), timestamp: now, createdAt: now };
  if (isPocketBaseConfigured && pb.authStore.isValid && companyId) {
    void pb.collection('audit_logs').create(entry as any).catch(() => {});
  }
  const list = loadJSON<AuditLog[]>(LS.audit, []);
  list.unshift(entry);
  saveJSON(LS.audit, list.slice(0, 500));
  return entry;
}

export async function fetchAuditLogs(max = 200): Promise<AuditLog[]> {
  const local = loadJSON<AuditLog[]>(LS.audit, []).map((l: any) => ({
    ...l,
    createdAt: l.createdAt ?? l.timestamp ?? Date.now(),
  }));
  if (isPocketBaseConfigured && pb.authStore.isValid) {
    try {
      const cid = getCurrentCompanyId();
      const filter = cid ? `companyId="${cid}"` : undefined;
      const items = await pbList<any>('audit_logs', { page: 1, perPage: max, filter, sort: '-updated' });
      if (items.length > 0) {
        const byId = new Map<string, AuditLog>();
        for (const it of items) byId.set(it.id, { ...it, createdAt: it.createdAt ?? it.timestamp ?? Date.now() });
        for (const loc of local) if (!byId.has(loc.id)) byId.set(loc.id, loc);
        return Array.from(byId.values()).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, max);
      }
    } catch { /* fallback local */ }
  }
  return local.slice(0, max);
}

export function getAuditLogs(): AuditLog[] { return loadJSON<AuditLog[]>(LS.audit, []); }
export function clearAuditLogs(): void { saveJSON(LS.audit, []); }
export function saveTarifVersion(userEmail: string, data: Record<string, unknown>, note?: string) {
  const list = loadJSON<any[]>(LS_TARIF_VERSIONS, []);
  const version = (list[0]?.version ?? 0) + 1;
  const entry = { id: genId(), version, userEmail, data, note: note ?? '', createdAt: Date.now() };
  list.unshift(entry);
  saveJSON(LS_TARIF_VERSIONS, list.slice(0, 100));
  return entry;
}
export function fetchTarifVersions() { return loadJSON<any[]>(LS_TARIF_VERSIONS, []); }
