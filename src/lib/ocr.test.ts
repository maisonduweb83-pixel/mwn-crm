import { afterEach, describe, expect, it, vi } from 'vitest';
import { extraireFacture } from './ocr';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('analyse de facture', () => {
  it('ne fournit aucune donnée inventée quand le service est indisponible', async () => {
    vi.stubEnv('VITE_OCR_ENDPOINT', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const result = await extraireFacture(new File(['facture'], 'facture.pdf'));
    expect(result).toEqual({ consommationKwh: null, montantEuros: null, fournisseur: null, mode: 'unavailable' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renvoie des valeurs analysées uniquement après une réponse valide', async () => {
    vi.stubEnv('VITE_OCR_ENDPOINT', 'https://example.test/ocr');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ consommationKwh: 3200, montantEuros: 850, fournisseur: 'Fournisseur' }),
    }));
    await expect(extraireFacture(new File(['facture'], 'facture.pdf'))).resolves.toEqual({
      consommationKwh: 3200,
      montantEuros: 850,
      fournisseur: 'Fournisseur',
      mode: 'api',
    });
  });

  it('affiche une erreur compréhensible en cas d’échec de l’analyse', async () => {
    vi.stubEnv('VITE_OCR_ENDPOINT', 'https://example.test/ocr');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(extraireFacture(new File(['facture'], 'facture.pdf'))).rejects.toThrow('saisir les informations manuellement');
  });
});
