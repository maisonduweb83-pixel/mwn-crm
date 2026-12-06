export const CONTACT_EMAIL = 'maisonduweb83@gmail.com';
export const CONTACT_PHONE = '06 95 38 63 28';
export const CONTACT_PHONE_HREF = 'tel:+33695386328';
export const SEAT_PRICE = 69;
export const SEAT_MIN = 1;
export const SEAT_MAX = 500;

export const NAV_ITEMS = [
  { label: 'Secteurs', id: 'secteurs' },
  { label: 'Simulation', id: 'simulation' },
  { label: 'Démo', id: 'demo' },
  { label: 'Pilotage', id: 'pilotage' },
  { label: 'Tarifs', id: 'tarifs' },
  { label: 'FAQ', id: 'faq' },
];

export function clampSeats(v: number) {
  return Math.min(SEAT_MAX, Math.max(SEAT_MIN, Number.isFinite(v) ? Math.round(v) : SEAT_MIN));
}

export function formatEur(v: number) {
  return `${v.toLocaleString('fr-FR')} €`;
}
