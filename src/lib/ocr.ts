export interface OcrResult {
  consommationKwh: number | null;
  montantEuros: number | null;
  fournisseur: string | null;
  mode: 'unavailable' | 'api';
}

export async function extraireFacture(file: File): Promise<OcrResult> {
  if (!file.size) throw new Error('Le fichier sélectionné est vide.');
  const endpoint = import.meta.env.VITE_OCR_ENDPOINT ?? '';
  if (!endpoint) return { consommationKwh: null, montantEuros: null, fournisseur: null, mode: 'unavailable' };
  try {
    const form = new FormData();
    form.append('file', file);
    const response = await fetch(endpoint, { method: 'POST', body: form });
    if (!response.ok) throw new Error('Analyse indisponible.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') throw new Error('Résultat invalide.');
    const result = data as Record<string, unknown>;
    const toNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
    return {
      consommationKwh: toNumber(result.consommationKwh),
      montantEuros: toNumber(result.montantEuros),
      fournisseur: typeof result.fournisseur === 'string' ? result.fournisseur : null,
      mode: 'api',
    };
  } catch {
    throw new Error("Impossible d'analyser cette facture. Vous pouvez saisir les informations manuellement.");
  }
}
