import { beforeEach, describe, expect, it } from 'vitest';
import { isValidCoords, normalizeCoords } from './geocode';
import { createInvoiceFromSale, emitInvoice, fetchInvoices, findActiveInvoiceForSale, nextInvoiceNumber, saveInvoice } from './invoices';
import { mapMembershipToCommercial } from './admin';
import { hasPermission } from './rbac';
import { pb } from './pb';
import type { Sale } from '../types';

describe('geocode & GPS validation', () => {
  it('rejette (0,0) et valeurs invalides', () => {
    expect(isValidCoords(0, 0)).toBe(false);
    expect(isValidCoords(null, null)).toBe(false);
    expect(isValidCoords(undefined, 5.9)).toBe(false);
    expect(isValidCoords(95, 5.9)).toBe(false);
    expect(isValidCoords(43.1242, 5.928)).toBe(true);
  });

  it('normalise les coordonnées PocketBase par défaut (0,0) vers null', () => {
    expect(normalizeCoords(0, 0)).toEqual({ lat: null, lng: null });
    expect(normalizeCoords(43.2965, 5.3698)).toEqual({ lat: 43.2965, lng: 5.3698 });
  });

  it('mappe un commercial avec état connecté/déconnecté et position GPS', () => {
    const now = Date.now();
    const online = mapMembershipToCommercial({
      id: 'm1', userId: 'u1', prenom: 'Jean', nom: 'Test', email: 'jean@test.fr',
      isActive: true, isOnline: true, lastSeenAt: now - 5000, lastLat: 43.12, lastLng: 5.92, lastPositionAt: now - 5000,
    });
    expect(online.isOnline).toBe(true);
    expect(online.lastLat).toBe(43.12);

    const stale = mapMembershipToCommercial({
      id: 'm2', userId: 'u2', prenom: 'Bob', nom: 'Offline', email: 'bob@test.fr',
      isActive: true, isOnline: true, lastSeenAt: now - 5 * 60_000, lastLat: 0, lastLng: 0,
    });
    expect(stale.isOnline).toBe(false);
    expect(stale.lastLat).toBeNull();
  });
});

describe('workflow facturation & anti-doublon', () => {
  beforeEach(() => {
    pb.authStore.clear();
    localStorage.clear();
  });

  it('crée une facture en attente (brouillon), émet vers emise (≠ payee), et empêche les doublons', async () => {
    const sale: Sale = {
      id: 'sale12345678901',
      reference: 'VTE-2026-1001',
      statut: 'validee',
      montantHT: 10000,
      montantTTC: 12000,
      equipments: ['pv'],
      clientNom: 'Sophie Martin',
      companyId: 'comp001',
      ownerId: 'user001',
      commercialId: 'user001',
      validatedAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const inv = await createInvoiceFromSale(sale, { companyId: 'comp001', initialStatus: 'brouillon' });
    expect(inv.numero).toBe('FAC-2026-00001');
    expect(inv.statut).toBe('brouillon');
    expect(inv.saleId).toBe(sale.id);
    expect(inv.montantTVA).toBe(2000);

    // Tentative de doublon sur la même vente doit échouer
    await expect(createInvoiceFromSale(sale, { companyId: 'comp001' })).rejects.toThrow(/existe déjà/);

    // Passage de "en attente" (brouillon) -> "déjà réalisée" (emise) — jamais payee automatiquement
    const emitted = await emitInvoice({ ...inv, issuedAt: 0 });
    expect(emitted.statut).toBe('emise');
    expect(emitted.statut).not.toBe('payee');
    expect(emitted.issuedAt).toBeTruthy();

    const active = await findActiveInvoiceForSale('comp001', sale.id);
    expect(active?.id).toBe(inv.id);
    expect(active?.statut).toBe('emise');

    // Si annulée, on peut créer une nouvelle facture avec numéro incrémenté
    await saveInvoice({ ...emitted, statut: 'annulee' });
    const nextNum = await nextInvoiceNumber('comp001', 'FAC');
    expect(nextNum).toBe('FAC-2026-00002');
    const reinvoiced = await createInvoiceFromSale(sale, { companyId: 'comp001' });
    expect(reinvoiced.numero).toBe('FAC-2026-00002');
    const list = await fetchInvoices('comp001');
    expect(list.length).toBe(2);
  });
});

describe('permissions RBAC', () => {
  it('applique les droits admin vs commercial', () => {
    const admin = { id: 'a1', email: 'a@test.fr', role: 'admin' as const, prenom: 'A', nom: 'B' };
    const comm = { id: 'c1', email: 'c@test.fr', role: 'commercial' as const, prenom: 'C', nom: 'D' };
    expect(hasPermission(admin, 'admin:access')).toBe(true);
    expect(hasPermission(admin, 'billing:manage')).toBe(true);
    expect(hasPermission(comm, 'admin:access')).toBe(false);
    expect(hasPermission(comm, 'billing:manage')).toBe(false);
    expect(hasPermission(comm, 'data:write_own')).toBe(true);
    expect(hasPermission(null, 'data:read_own')).toBe(false);
  });
});
