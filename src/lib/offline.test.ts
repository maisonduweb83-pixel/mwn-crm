import { describe, it, expect } from 'vitest';
import { saveDraft, loadDrafts, deleteDraft, hasDraft, enqueuePending, getPending, dequeuePending, resolveConflict } from './offline';

describe('offline', () => {
  it('sauvegarde et charge un brouillon', () => {
    const sim = { id: 'sim1', updatedAt: Date.now() } as any;
    saveDraft(sim);
    expect(hasDraft('sim1')).toBe(true);
    expect(loadDrafts().length).toBeGreaterThan(0);
    deleteDraft('sim1');
    expect(hasDraft('sim1')).toBe(false);
  });

  it('file d’attente pending', () => {
    enqueuePending({ type: 'simulation', id: 's1', queuedAt: Date.now() });
    expect(getPending().some((p) => p.id === 's1')).toBe(true);
    dequeuePending('simulation', 's1');
    expect(getPending().some((p) => p.id === 's1')).toBe(false);
  });

  it('résolution de conflit garde la version la plus récente', () => {
    const local = { id: 'x', updatedAt: 100 } as any;
    const remote = { id: 'x', updatedAt: 200 } as any;
    expect(resolveConflict(local, remote)).toBe(remote);
    expect(resolveConflict(remote, local)).toBe(remote);
  });
});
