export interface PieceAirAir {
  nom: string;
  surface: number;
  exposition: 'nord' | 'sud' | 'est' | 'ouest';
  fenetres: number;
  usage: 'sejour' | 'chambre' | 'bureau' | 'autre';
}

export interface PacAirAirInputs {
  pieces: PieceAirAir[];
  isolation: string;
  occupants: number;
}

export interface PieceResult {
  nom: string;
  surface: number;
  besoinFrigorifiqueW: number;
  besoinChauffageW: number;
  puissanceUniteW: number;
}

export interface PacAirAirResult {
  pieces: PieceResult[];
  puissanceInterieureTotaleW: number;
  puissanceExterieureW: number;
  nombreUnitesInterieures: number;
  consommationEstimeeKwh: number;
  economieEstimeeEuros: number;
  coutInstallationEuros: number | null;
}

const EXPOSITION_FACTEUR: Record<PieceAirAir['exposition'], number> = {
  nord: 0.9,
  sud: 1.2,
  est: 1.05,
  ouest: 1.1,
};

const USAGE_FACTEUR: Record<PieceAirAir['usage'], number> = {
  sejour: 1.1,
  chambre: 1.0,
  bureau: 1.05,
  autre: 1.0,
};

const ISOLATION_FACTEUR: Record<string, number> = {
  faible: 1.3,
  moyenne: 1.0,
  bonne: 0.85,
  excellente: 0.75,
  'tres-bonne': 0.75,
};

export function calculerBesoinFrigorifique(piece: PieceAirAir, isolation: string): number {
  const base = piece.surface * 100; // 100 W/m² base
  const iso = ISOLATION_FACTEUR[isolation] ?? 1.0;
  const exp = EXPOSITION_FACTEUR[piece.exposition] ?? 1.0;
  const fen = 1 + piece.fenetres * 0.15;
  const usage = USAGE_FACTEUR[piece.usage] ?? 1.0;
  return Math.round(base * iso * exp * fen * usage);
}

export function calculerBesoinChauffage(piece: PieceAirAir, isolation: string): number {
  const base = piece.surface * 80; // 80 W/m² chauffage
  const iso = ISOLATION_FACTEUR[isolation] ?? 1.0;
  return Math.round(base * iso);
}

export function calculerPacAirAir(input: PacAirAirInputs): PacAirAirResult {
  const pieces: PieceResult[] = input.pieces.map((p) => {
    const frig = calculerBesoinFrigorifique(p, input.isolation);
    const chauff = calculerBesoinChauffage(p, input.isolation);
    const puissanceUniteW = Math.max(frig, chauff);
    return { nom: p.nom, surface: p.surface, besoinFrigorifiqueW: frig, besoinChauffageW: chauff, puissanceUniteW };
  });

  const puissanceInterieureTotaleW = pieces.reduce((a, p) => a + p.puissanceUniteW, 0);
  const maxPiece = pieces.reduce((a, p) => Math.max(a, p.puissanceUniteW), 0);
  const puissanceExterieureW = Math.max(puissanceInterieureTotaleW, Math.round(maxPiece * 1.2));
  const nombreUnitesInterieures = pieces.length;
  const consommationEstimeeKwh = Math.round((puissanceExterieureW / 1000) * 1200); // ~1200 h/an
  const economieEstimeeEuros = Math.round(consommationEstimeeKwh * 0.15); // économie indicative
  const coutInstallationEuros = null; // à configurer direction

  return {
    pieces,
    puissanceInterieureTotaleW,
    puissanceExterieureW,
    nombreUnitesInterieures,
    consommationEstimeeKwh,
    economieEstimeeEuros,
    coutInstallationEuros,
  };
}

export function puissanceExterieureKw(result: PacAirAirResult): number {
  return Math.round((result.puissanceExterieureW / 1000) * 10) / 10;
}
