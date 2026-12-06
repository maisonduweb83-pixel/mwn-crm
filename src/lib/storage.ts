const PREFIX = 'mdwn.energy.';
const LEGACY_PREFIX = 'onniva.energy.';

export const LS = {
  sims: `${PREFIX}sims.v1`,
  prospects: `${PREFIX}prospects.v1`,
  session: `${PREFIX}session.v1`,
  appointments: `${PREFIX}appointments.v1`,
  proposals: `${PREFIX}proposals.v1`,
  sales: `${PREFIX}sales.v1`,
  invoices: `${PREFIX}invoices.v1`,
  payments: `${PREFIX}payments.v1`,
  audit: `${PREFIX}audit.v1`,
};

/**
 * Reprend les données locales enregistrées sous l'ancien nom de marque
 * afin qu'aucun brouillon, prospect ou paramètre ne soit perdu.
 */
export function migrateLegacyStorage(): void {
  try {
    const legacyKeys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(LEGACY_PREFIX)) legacyKeys.push(key);
    }
    for (const key of legacyKeys) {
      const nextKey = PREFIX + key.slice(LEGACY_PREFIX.length);
      const value = localStorage.getItem(key);
      if (value !== null && localStorage.getItem(nextKey) === null) {
        localStorage.setItem(nextKey, value);
      }
      localStorage.removeItem(key);
    }
  } catch {
    // Stockage indisponible : aucune migration nécessaire.
  }
}

export const genId = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15).padEnd(15, '0');

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible : on ignore silencieusement.
  }
}
