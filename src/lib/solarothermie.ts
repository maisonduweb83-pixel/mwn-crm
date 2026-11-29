export interface SolarothermieInputs {
  occupants: number;
  besoinECSLitres: number;
  surfaceToiture: number;
  orientation: string;
  inclinaison: number | null;
  besoinChauffageKwh: number;
  stockage: number;
  systemeComplementaire: string;
}

export interface SolarothermieResult {
  besoinECSKwh: number;
  productionSolaireKwh: number;
  partCouvertPct: number;
  economieAnnuelleKwh: number;
  coutEstimeEuros: number | null;
  hypotheses: string[];
}

const PRODUCTION_PAR_M2 = 500; // kWh/m²/an solaire thermique (zone moyenne)

const ORIENTATION_FACTEUR: Record<string, number> = {
  Sud: 1.0,
  'Sud-Est': 0.95,
  'Sud-Ouest': 0.95,
  Est: 0.8,
  Ouest: 0.8,
  Nord: 0.5,
};

export function calculerSolarothermie(input: SolarothermieInputs): SolarothermieResult {
  const besoinECSKwh = Math.round(input.besoinECSLitres * 365 * 0.00116); // 1 L eau 50°C = ~0.00116 kWh? approx 4.18 kJ/kgK * 40K /3600
  const facteurOrientation = ORIENTATION_FACTEUR[input.orientation] ?? 0.85;
  const surfaceCapteur = Math.min(input.surfaceToiture, 10);
  const productionSolaireKwh = Math.round(surfaceCapteur * PRODUCTION_PAR_M2 * facteurOrientation);
  const partCouvertPct = besoinECSKwh > 0 ? Math.min(100, Math.round((productionSolaireKwh / besoinECSKwh) * 100)) : 0;
  const economie = Math.min(productionSolaireKwh, besoinECSKwh);
  return {
    besoinECSKwh,
    productionSolaireKwh,
    partCouvertPct,
    economieAnnuelleKwh: economie,
    coutEstimeEuros: null,
    hypotheses: [
      `Surface capteur estimée : ${surfaceCapteur} m².`,
      `Orientation : ${input.orientation}.`,
      `Production solaire thermique : ${productionSolaireKwh} kWh/an.`,
      `Part des besoins ECS couverts : ${partCouvertPct} %.`,
      'Estimation commerciale — étude technique définitive requise.',
    ],
  };
}
