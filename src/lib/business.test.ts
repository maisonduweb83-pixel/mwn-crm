import { describe, it, expect } from 'vitest';
import { createProposalRef, createDraftProposal } from './proposals';
import { createSaleRef } from './sales';
import { assertInvoiceMutable, createDraftInvoice, invoicePrefix, saveInvoice } from './invoices';
import { createPayment, savePayment } from './payments';

describe('business refs', () => {
  it('génère une référence proposition', () => {
    const ref = createProposalRef();
    expect(ref).toMatch(/^PROP-\d{6}-\d{4}$/);
  });

  it('crée un brouillon de proposition', () => {
    const p = createDraftProposal({ totalHT: 1000, totalTVA: 200, totalTTC: 1200 });
    expect(p.status).toBe('brouillon');
    expect(p.totalTTC).toBe(1200);
    expect(p.id).toBeTruthy();
  });

  it('génère une référence vente', () => {
    const ref = createSaleRef();
    expect(ref).toMatch(/^VTE-\d{4}-\d{4}$/);
  });
});

describe('facturation conforme', () => {
  it('préfixes facture/avoir/acompte/solde', () => {
    expect(invoicePrefix('facture')).toBe('FAC');
    expect(invoicePrefix('avoir')).toBe('AVO');
    expect(invoicePrefix('acompte')).toBe('ACP');
    expect(invoicePrefix('solde')).toBe('SOL');
  });

  it('verrouille les montants après émission', () => {
    const issued = createDraftInvoice({ id: 'i1', numero: 'FAC-2026-00001', statut: 'emise', montantHT: 100, montantTVA: 20, montantTTC: 120 });
    expect(() => assertInvoiceMutable(issued, { ...issued, montantHT: 200 })).toThrow(/immuable/);
    expect(() => assertInvoiceMutable(issued, { ...issued, statut: 'brouillon' })).toThrow(/brouillon interdit/);
  });

  it('autorise changement de statut après émission (pas montants)', () => {
    const issued = createDraftInvoice({ id: 'i1', numero: 'FAC-2026-00001', statut: 'emise', montantHT: 100, montantTVA: 20, montantTTC: 120 });
    expect(() => assertInvoiceMutable(issued, { ...issued, statut: 'payee', paidAt: Date.now() })).not.toThrow();
  });

  it('rejette une facture dont les totaux ne correspondent pas', async () => {
    await expect(saveInvoice(createDraftInvoice({
      id: 'i2',
      companyId: 'comp001',
      numero: 'FAC-2026-00002',
      montantHT: 100,
      montantTVA: 20,
      montantTTC: 999,
    }))).rejects.toThrow(/Incohérence financière/);
  });

  it('rejette un paiement nul ou négatif', async () => {
    await expect(savePayment(createPayment({
      id: 'p1',
      companyId: 'comp001',
      montant: 0,
    }))).rejects.toThrow(/Montant de paiement invalide/);
  });
});
