import { describe, expect, it } from 'vitest';
import type { Invoice } from '../types';
import { buildInvoicePDF, sanitizePdfText } from './pdf';

describe('PDF facture UTF-8', () => {
  it('normalise les caractères accentués sans garder de corruption', () => {
    expect(sanitizePdfText('Éléonore à la Côte d’Azur · Géothermie · 2026')).toBe(
      'Éléonore à la Côte d’Azur · Géothermie · 2026',
    );
    expect(sanitizePdfText('TÃ©lÃ©phone')).toBe('Téléphone');
  });

  it('génère un PDF facture non vide avec les données françaises', () => {
    const invoice: Invoice = {
      id: 'invoice-test',
      type: 'facture',
      numero: 'FAC-2026-00001',
      statut: 'emise',
      clientNom: 'Éléonore D’Angelo',
      clientAdresse: '12 rue de la République',
      clientCodePostal: '83000',
      clientVille: 'Toulon',
      montantHT: 100,
      montantTVA: 20,
      montantTTC: 120,
      issuedAt: Date.now(),
      companyId: 'comp001',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const doc = buildInvoicePDF(invoice);
    const blob = doc.output('blob');
    expect(blob.size).toBeGreaterThan(1000);
    expect(doc.getNumberOfPages()).toBeGreaterThan(0);
  });
});
