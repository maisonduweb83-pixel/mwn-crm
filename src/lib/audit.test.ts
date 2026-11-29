import { describe, it, expect } from 'vitest';
import { logAction, fetchAuditLogs, clearAuditLogs, saveTarifVersion, fetchTarifVersions } from './audit';

describe('audit', () => {
  it('enregistre une action', () => {
    clearAuditLogs();
    const e = logAction({ userId: 'u1', userEmail: 'a@b.fr', action: 'create', entity: 'commercial', entityId: 'c1' });
    expect(e.id).toBeTruthy();
    expect(fetchAuditLogs().length).toBe(1);
    expect(fetchAuditLogs()[0].action).toBe('create');
  });

  it('cap à 500 entrées', () => {
    clearAuditLogs();
    for (let i = 0; i < 510; i++) logAction({ userId: 'u', userEmail: 'u@u.fr', action: 'x', entity: 'y' });
    expect(fetchAuditLogs(1000).length).toBe(500);
  });

  it('versionne les tarifs', () => {
    const v = saveTarifVersion('admin@maisonduweb.fr', { pv3: 12000 }, 'Mise à jour PV');
    expect(v.version).toBeGreaterThanOrEqual(1);
    expect(fetchTarifVersions().length).toBeGreaterThan(0);
  });
});
