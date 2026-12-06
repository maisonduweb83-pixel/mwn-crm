import { describe, it, expect } from 'vitest';
import { logAction, fetchAuditLogs, clearAuditLogs, saveTarifVersion, fetchTarifVersions } from './audit';

describe('audit', () => {
  it('enregistre une action', async () => {
    clearAuditLogs();
    const e = logAction({ userId: 'u1', userEmail: 'a@b.fr', action: 'create', entity: 'commercial', entityId: 'c1' });
    expect(e.id).toBeTruthy();
    const logs = await fetchAuditLogs();
    expect(logs.length).toBe(1);
    expect(logs[0].action).toBe('create');
  });

  it('cap à 500 entrées', async () => {
    clearAuditLogs();
    for (let i = 0; i < 510; i++) logAction({ userId: 'u', userEmail: 'u@u.fr', action: 'x', entity: 'y' });
    const logs = await fetchAuditLogs(1000);
    expect(logs.length).toBe(500);
  });

  it('versionne les tarifs', () => {
    const v = saveTarifVersion('admin@maisonduweb.fr', { pv3: 12000 }, 'Mise à jour PV');
    expect(v.version).toBeGreaterThanOrEqual(1);
    expect(fetchTarifVersions().length).toBeGreaterThan(0);
  });
});