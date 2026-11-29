export interface OcrResult {
  consommationKwh: number | null;
  montantEuros: number | null;
  fournisseur: string | null;
  mode: 'demo' | 'api';
}

/**
 * Extraction OCR d'une facture.
 * - En mode démo (pas de clé API), renvoie des valeurs simulées pour vérification par le commercial.
 * - En production, brancher une API OCR (ex. Google Vision, Tesseract serveur) via VITE_OCR_ENDPOINT.
 */
export async function extraireFacture(file: File): Promise<OcrResult> {
  const endpoint = import.meta.env.VITE_OCR_ENDPOINT ?? '';
  if (endpoint) {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(endpoint, { method: 'POST', body: form });
      if (res.ok) {
        const data = await res.json();
        return { consommationKwh: data.consommationKwh ?? null, montantEuros: data.montantEuros ?? null, fournisseur: data.fournisseur ?? null, mode: 'api' };
      }
    } catch {
      // fall through to demo
    }
  }
  // Mode démo : valeurs simulées à vérifier
  await new Promise((r) => setTimeout(r, 600));
  return { consommationKwh: 4200, montantEuros: 980, fournisseur: 'EDF (démo)', mode: 'demo' };
}
