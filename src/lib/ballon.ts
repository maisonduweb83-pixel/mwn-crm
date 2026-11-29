export interface BallonInputs {
  occupants: number;
  sallesBains: number;
  douches: number;
  baignoires: number;
  volumeActuel: number;
  emplacement: string;
  temperatureLocal: number;
}

export interface BallonResult {
  besoinJournalierLitres: number;
  volumeRecommande: number;
  consommationActuelleKwh: number;
  consommationFutureKwh: number;
  economieAnnuelleKwh: number;
  puissanceNecessaireKw: number;
  coutEstimeEuros: number | null;
}

const BESOIN_PAR_PERSONNE = 50; // litres/jour/personne
const BESOIN_BAIN = 80; // litres par bain

export function calculerBesoinECS(input: BallonInputs): number {
  let besoin = input.occupants * BESOIN_PAR_PERSONNE;
  besoin += input.baignoires * BESOIN_BAIN;
  besoin += input.douches * 5; // appoint
  return Math.round(besoin);
}

export function calculerVolumeRecommande(besoinJournalier: number): number {
  return Math.max(150, Math.ceil(besoinJournalier * 1.2 / 50) * 50);
}

export function calculerConsommationBallon(volume: number, cop: number = 3.2): number {
  // ~ 4 kWh par m³ d'eau chauffée de 10°C à 60°C, divisé par COP
  const kwhThermique = (volume / 1000) * 4 * 365;
  return Math.round(kwhThermique / cop);
}

export function simulerBallonThermodynamique(input: BallonInputs): BallonResult {
  const besoin = calculerBesoinECS(input);
  const volume = calculerVolumeRecommande(besoin);
  const consommationActuelle = calculerConsommationBallon(volume, 1); // résistance électrique COP 1
  const consommationFuture = calculerConsommationBallon(volume, 3.2);
  const economie = Math.max(0, consommationActuelle - consommationFuture);
  const puissance = volume <= 200 ? 1.5 : volume <= 270 ? 2.0 : 2.5;
  return {
    besoinJournalierLitres: besoin,
    volumeRecommande: volume,
    consommationActuelleKwh: consommationActuelle,
    consommationFutureKwh: consommationFuture,
    economieAnnuelleKwh: economie,
    puissanceNecessaireKw: puissance,
    coutEstimeEuros: null,
  };
}
