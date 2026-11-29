export interface GeothermieInputs {
  surfaceHabitable: number;
  surfaceTerrain: number;
  natureTerrain: 'argileux' | 'sableux' | 'rocheux' | 'limoneux';
  besoinThermiqueKw: number;
  typeCaptage: 'horizontal' | 'vertical';
  accesChantier: boolean;
}

export interface GeothermieResult {
  besoinThermiqueKw: number;
  surfaceCaptageM2: number;
  profondeurForageM: number | null;
  faisabilite: 'favorable' | 'a-etudier' | 'contrainte';
  demandeEtudeTechnique: boolean;
  hypotheses: string[];
}

const CAPTAGE_PAR_M2: Record<string, number> = {
  argileux: 25, // W/m²
  sableux: 20,
  rocheux: 35,
  limoneux: 22,
};

export function calculerGeothermie(input: GeothermieInputs): GeothermieResult {
  const rendement = CAPTAGE_PAR_M2[input.natureTerrain] ?? 22;
  const besoinW = input.besoinThermiqueKw * 1000;
  const surfaceCaptageM2 = Math.round(besoinW / rendement);
  const profondeurForageM = input.typeCaptage === 'vertical' ? Math.round(besoinW / 50) : null;
  let faisabilite: GeothermieResult['faisabilite'] = 'favorable';
  if (surfaceCaptageM2 > input.surfaceTerrain * 2) faisabilite = 'contrainte';
  else if (!input.accesChantier) faisabilite = 'a-etudier';
  return {
    besoinThermiqueKw: input.besoinThermiqueKw,
    surfaceCaptageM2,
    profondeurForageM,
    faisabilite,
    demandeEtudeTechnique: true,
    hypotheses: [
      `Surface captage estimée : ${surfaceCaptageM2} m² (${input.typeCaptage}).`,
      input.typeCaptage === 'vertical' ? `Forage estimé : ${profondeurForageM} m.` : 'Captage horizontal.',
      `Nature du terrain : ${input.natureTerrain}.`,
      'Dimensionnement définitif requiert une étude de sol et du terrain.',
      'Estimation commerciale — étude technique définitive requise.',
    ],
  };
}
