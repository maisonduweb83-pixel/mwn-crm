export type StatutAbonnement = 'actif' | 'essai' | 'suspendu' | 'annule';

export const SEAT_PRICE_MONTHLY_EUR = 69;
export const SEAT_MIN = 1;
export const SEAT_MAX = 500;

export interface Abonnement {
  /** Modèle unifié: facturation par siège */
  seats: number;
  pricePerSeatEur: number;
  statut: StatutAbonnement;
  dateDebut: number;
  prochaineFacturation: number;
  montantMensuel: number;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  /** Compat lecture anciens enregistrements */
  plan?: string;
}

const LS_BILLING = 'mdwn.energy.billing.v1';

export function clampSeats(n: number): number {
  if (!Number.isFinite(n)) return SEAT_MIN;
  return Math.min(SEAT_MAX, Math.max(SEAT_MIN, Math.round(n)));
}

export function computeMonthlyTotal(seats: number): number {
  return clampSeats(seats) * SEAT_PRICE_MONTHLY_EUR;
}

export function computeAnnualIndicative(seats: number): number {
  return computeMonthlyTotal(seats) * 12;
}

function migrate(raw: unknown): Abonnement | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const statut = (['actif', 'essai', 'suspendu', 'annule'].includes(String(r.statut)) ? r.statut : 'essai') as StatutAbonnement;
  const now = Date.now();
  // Nouveau format
  if (typeof r.seats === 'number' || typeof r.pricePerSeatEur === 'number') {
    const seats = clampSeats(Number(r.seats ?? 1));
    return {
      seats,
      pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
      statut,
      dateDebut: typeof r.dateDebut === 'number' ? r.dateDebut : now,
      prochaineFacturation: typeof r.prochaineFacturation === 'number' ? r.prochaineFacturation : now + 30 * 86400000,
      montantMensuel: computeMonthlyTotal(seats),
      stripeCustomerId: typeof r.stripeCustomerId === 'string' ? r.stripeCustomerId : undefined,
      stripeSubscriptionId: typeof r.stripeSubscriptionId === 'string' ? r.stripeSubscriptionId : undefined,
    };
  }
  // Ancien format Starter/Pro/Entreprise
  const plan = String(r.plan ?? '');
  const seatsFromPlan = plan === 'starter' ? 6 : plan === 'pro' ? 15 : plan === 'entreprise' ? 20 : 1;
  const seats = clampSeats(seatsFromPlan);
  return {
    seats,
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    statut,
    dateDebut: typeof r.dateDebut === 'number' ? r.dateDebut : now,
    prochaineFacturation: typeof r.prochaineFacturation === 'number' ? r.prochaineFacturation : now + 30 * 86400000,
    montantMensuel: computeMonthlyTotal(seats),
    stripeCustomerId: typeof r.stripeCustomerId === 'string' ? r.stripeCustomerId : undefined,
    stripeSubscriptionId: typeof r.stripeSubscriptionId === 'string' ? r.stripeSubscriptionId : undefined,
  };
}

export function getAbonnement(): Abonnement {
  try {
    const raw = localStorage.getItem(LS_BILLING);
    if (raw) {
      const parsed = JSON.parse(raw);
      const migrated = migrate(parsed);
      if (migrated) {
        // Persist migration silently
        localStorage.setItem(LS_BILLING, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch { /* ignore */ }
  const now = Date.now();
  return {
    seats: 1,
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    statut: 'essai',
    dateDebut: now,
    prochaineFacturation: now + 30 * 86400000,
    montantMensuel: 0,
  };
}

export function saveAbonnement(a: Abonnement): void {
  const normalized: Abonnement = {
    ...a,
    seats: clampSeats(a.seats),
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    montantMensuel: a.statut === 'essai' && a.montantMensuel === 0 ? 0 : computeMonthlyTotal(a.seats),
  };
  localStorage.setItem(LS_BILLING, JSON.stringify(normalized));
}

export async function creerSessionPaiement(seats: number): Promise<{ url: string; mode: 'stripe' | 'demo' }> {
  const endpoint = import.meta.env.VITE_STRIPE_CHECKOUT_ENDPOINT ?? '';
  const publishable = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? '';
  const normalizedSeats = clampSeats(seats);
  if (endpoint && publishable) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seats: normalizedSeats,
          pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
          currency: 'eur',
          interval: 'month',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return { url: data.url, mode: 'stripe' };
      }
    } catch { /* fall through */ }
  }
  return { url: '', mode: 'demo' };
}

export function activerAbonnement(seats: number): Abonnement {
  const s = clampSeats(seats);
  const now = Date.now();
  const a: Abonnement = {
    seats: s,
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    statut: 'actif',
    dateDebut: now,
    prochaineFacturation: now + 30 * 86400000,
    montantMensuel: computeMonthlyTotal(s),
  };
  saveAbonnement(a);
  return a;
}

export function annulerAbonnement(): Abonnement {
  const a = getAbonnement();
  a.statut = 'annule';
  saveAbonnement(a);
  return a;
}
