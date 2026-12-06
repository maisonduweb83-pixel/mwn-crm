import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  licences: [] as Array<Record<string, unknown>>,
  invitations: [] as Array<Record<string, unknown>>,
}));

vi.mock('./pb', () => ({
  pb: {
    authStore: { isValid: true, record: { id: 'user-1' } },
    createBatch: () => ({
      collection: () => ({ create: vi.fn(), update: vi.fn(), delete: vi.fn() }),
      send: mocks.send,
    }),
  },
  isPocketBaseConfigured: true,
  getCurrentCompanyId: () => 'company-1',
  pbListAll: (collection: string) => Promise.resolve(collection === 'licenses' ? mocks.licences : mocks.invitations),
}));

import { assignLicence, revokeLicence } from './licences';

beforeEach(() => {
  mocks.send.mockReset().mockRejectedValue(new Error('PocketBase HTTP 500'));
  mocks.licences = [{
    id: 'licence-1',
    companyId: 'company-1',
    societeId: 'company-1',
    statut: 'disponible',
    createdAt: 1,
  }];
  mocks.invitations = [];
});

describe('écritures des places dans le service', () => {
  it('ne confirme pas une attribution si l’enregistrement groupé échoue', async () => {
    await expect(assignLicence('licence-1', 'user@example.com', undefined, 1)).rejects.toThrow('PocketBase HTTP 500');
    expect(mocks.send).toHaveBeenCalledOnce();
  });

  it('propage un échec de révocation au lieu de l’ignorer', async () => {
    await expect(revokeLicence('licence-1')).rejects.toThrow('PocketBase HTTP 500');
    expect(mocks.send).toHaveBeenCalledOnce();
  });
});
