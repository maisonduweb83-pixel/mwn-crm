import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  companyId: 'company-1' as string | null,
  getOne: vi.fn(),
  update: vi.fn(),
}));

vi.mock('./pb', () => ({
  pb: {
    authStore: { isValid: true },
    collection: () => ({ getOne: mocks.getOne, update: mocks.update }),
  },
  isPocketBaseConfigured: true,
  getCurrentCompanyId: () => mocks.companyId,
}));

import { fetchAbonnement, getAbonnement, saveAbonnementAsync, type Abonnement } from './billing';

const abonnement: Abonnement = {
  seats: 3,
  pricePerSeatEur: 69,
  statut: 'actif',
  dateDebut: 100,
  prochaineFacturation: 200,
  montantMensuel: 207,
};

beforeEach(() => {
  localStorage.clear();
  mocks.companyId = 'company-1';
  mocks.getOne.mockReset().mockResolvedValue({});
  mocks.update.mockReset().mockResolvedValue({});
});

describe('persistance de l’abonnement', () => {
  it('ne confirme pas une mise à jour si l’enregistrement distant échoue', async () => {
    mocks.update.mockRejectedValue(new Error('PocketBase HTTP 500'));

    await expect(saveAbonnementAsync(abonnement)).rejects.toThrow('PocketBase HTTP 500');
    expect(localStorage.getItem('mdwn.energy.billing.v1')).toBeNull();
  });

  it('enregistre d’abord sur le service puis actualise le cache local', async () => {
    await expect(saveAbonnementAsync(abonnement)).resolves.toMatchObject({ seats: 3, statut: 'actif' });

    expect(mocks.update).toHaveBeenCalledWith('company-1', expect.objectContaining({ subscriptionSeats: 3, monthlyTotal: 207 }));
    expect(getAbonnement()).toMatchObject({ seats: 3, statut: 'actif' });
  });

  it('conserve le tarif nul de l’essai lors du chargement et de la validation du cache', async () => {
    await expect(fetchAbonnement()).resolves.toMatchObject({ statut: 'essai', seats: 1, montantMensuel: 0 });
    expect(JSON.parse(localStorage.getItem('mdwn.energy.billing.v1') || '{}')).toMatchObject({
      statut: 'essai',
      montantMensuel: 0,
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('refuse la persistance distante si aucune entreprise n’est associée au compte', async () => {
    mocks.companyId = null;

    await expect(saveAbonnementAsync(abonnement)).rejects.toThrow("pas associé à une entreprise");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(localStorage.getItem('mdwn.energy.billing.v1')).toBeNull();
  });
});
