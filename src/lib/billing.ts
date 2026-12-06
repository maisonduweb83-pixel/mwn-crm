import { pb, isPocketBaseConfigured, getCurrentCompanyId } from './pb';

export type StatutAbonnement = 'actif' | 'essai' | 'suspendu' | 'annule';

export const SEAT_PRICE_MONTHLY_EUR = 69;
export const SEAT_MIN = 1;
export const SEAT_MAX = 500;

export interface Abonnement {
  seats: number;
  pricePerSeatEur: number;
  statut: StatutAbonnement;
  dateDebut: number;
  prochaineFacturation: number;
  montantMensuel: number;
  paddleCustomerId?: string;
  paddleSubscriptionId?: string;
  paddleTransactionId?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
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

function normalize(a: Abonnement): Abonnement {
  return {
    ...a,
    seats: clampSeats(a.seats),
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    montantMensuel: a.statut === 'essai' && a.montantMensuel === 0 ? 0 : computeMonthlyTotal(a.seats),
  };
}

function migrate(raw: unknown): Abonnement | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const statut = (['actif', 'essai', 'suspendu', 'annule'].includes(String(r.statut)) ? r.statut : 'essai') as StatutAbonnement;
  const now = Date.now();
  if (typeof r.seats === 'number' || typeof r.pricePerSeatEur === 'number') {
    const seats = clampSeats(Number(r.seats ?? 1));
    return normalize({
      seats,
      pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
      statut,
      dateDebut: typeof r.dateDebut === 'number' ? r.dateDebut : now,
      prochaineFacturation: typeof r.prochaineFacturation === 'number' ? r.prochaineFacturation : now + 30 * 86400000,
      montantMensuel: statut === 'essai' && Number(r.montantMensuel) === 0 ? 0 : computeMonthlyTotal(seats),
      paddleCustomerId: typeof r.paddleCustomerId === 'string' ? r.paddleCustomerId : undefined,
      paddleSubscriptionId: typeof r.paddleSubscriptionId === 'string' ? r.paddleSubscriptionId : undefined,
      paddleTransactionId: typeof r.paddleTransactionId === 'string' ? r.paddleTransactionId : undefined,
      stripeCustomerId: typeof r.stripeCustomerId === 'string' ? r.stripeCustomerId : undefined,
      stripeSubscriptionId: typeof r.stripeSubscriptionId === 'string' ? r.stripeSubscriptionId : undefined,
    });
  }
  const plan = String(r.plan ?? '');
  const seatsFromPlan = plan === 'starter' ? 6 : plan === 'pro' ? 15 : plan === 'entreprise' ? 20 : 1;
  const seats = clampSeats(seatsFromPlan);
  return normalize({
    seats,
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    statut,
    dateDebut: typeof r.dateDebut === 'number' ? r.dateDebut : now,
    prochaineFacturation: typeof r.prochaineFacturation === 'number' ? r.prochaineFacturation : now + 30 * 86400000,
    montantMensuel: computeMonthlyTotal(seats),
  });
}

function defaultAbonnement(): Abonnement {
  const now = Date.now();
  return { seats: 1, pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR, statut: 'essai', dateDebut: now, prochaineFacturation: now + 30 * 86400000, montantMensuel: 0 };
}

function readCache(): Abonnement | null {
  try {
    const raw = localStorage.getItem(LS_BILLING);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch { return null; }
}

function writeCache(a: Abonnement): void {
  try {
    const normalized = normalize(a);
    localStorage.setItem(LS_BILLING, JSON.stringify(normalized));
    if (JSON.stringify(readCache()) !== JSON.stringify(normalized)) {
      throw new Error("Impossible d'enregistrer l'abonnement sur cet appareil.");
    }
  } catch (error) {
    if (error instanceof Error && error.message === "Impossible d'enregistrer l'abonnement sur cet appareil.") throw error;
    throw new Error("Impossible d'enregistrer l'abonnement sur cet appareil.");
  }
}

function fromCompanyRecord(rec: any): Abonnement | null {
  if (!rec) return null;
  const seats = Number(rec.subscriptionSeats ?? rec.seats ?? 0);
  const statutRaw = String(rec.subscriptionStatus ?? '');
  const hasBilling = seats > 0 || !!statutRaw;
  if (!hasBilling) return null;
  const statut = (['actif', 'essai', 'suspendu', 'annule'].includes(statutRaw) ? statutRaw : 'essai') as StatutAbonnement;
  const now = Date.now();
  return normalize({
    seats: clampSeats(seats || 1),
    pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
    statut,
    dateDebut: typeof rec.subscriptionStart === 'number' ? rec.subscriptionStart : now,
    prochaineFacturation: typeof rec.nextBillingAt === 'number' ? rec.nextBillingAt : now + 30 * 86400000,
    montantMensuel: typeof rec.monthlyTotal === 'number' ? rec.monthlyTotal : computeMonthlyTotal(seats || 1),
    paddleCustomerId: rec.paddleCustomerId || undefined,
    paddleSubscriptionId: rec.paddleSubscriptionId || undefined,
    paddleTransactionId: rec.paddleTransactionId || undefined,
  });
}

async function persistToPB(a: Abonnement): Promise<void> {
  if (!isPocketBaseConfigured || !pb.authStore.isValid) return;
  const cid = getCurrentCompanyId();
  if (!cid) throw new Error("Votre compte n'est pas associé à une entreprise.");
  const n = normalize(a);
  try {
    await pb.collection('companies').update(cid, {
      subscriptionSeats: n.seats,
      seats: n.seats,
      subscriptionStatus: n.statut,
      pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR,
      monthlyTotal: n.montantMensuel,
      subscriptionStart: n.dateDebut,
      nextBillingAt: n.prochaineFacturation,
      paddleCustomerId: n.paddleCustomerId ?? '',
      paddleSubscriptionId: n.paddleSubscriptionId ?? '',
      paddleTransactionId: n.paddleTransactionId ?? '',
      billingUpdatedAt: Date.now(),
    });
  } catch (e) {
    throw e instanceof Error ? e : new Error("Échec de la persistance de l'abonnement.");
  }
}

export async function fetchAbonnement(): Promise<Abonnement> {
  if (!isPocketBaseConfigured) return getAbonnement();
  const cid = getCurrentCompanyId();
  if (!cid) return getAbonnement();
  try {
    const rec = await pb.collection('companies').getOne(cid);
    const fromPB = fromCompanyRecord(rec);
    if (fromPB) { writeCache(fromPB); return fromPB; }
    // Migrate local cache to PB if PB has no billing yet
    const cached = readCache();
    if (cached) { await persistToPB(cached); return cached; }
    const def = defaultAbonnement();
    writeCache(def);
    return def;
  } catch (e) {
    console.warn('[MDWN] fetchAbonnement PB:', e);
    return getAbonnement();
  }
}

export function getAbonnement(): Abonnement {
  return readCache() ?? defaultAbonnement();
}

export function saveAbonnement(a: Abonnement): void {
  const n = normalize(a);
  writeCache(n);
  void persistToPB(n);
}

export async function saveAbonnementAsync(a: Abonnement): Promise<Abonnement> {
  const n = normalize(a);
  await persistToPB(n);
  writeCache(n);
  return n;
}

declare global {
  interface Window {
    Paddle?: {
      Initialize: (options: { token: string; environment?: 'sandbox' }) => void;
      Checkout: { open: (options: { items: Array<{ priceId: string; quantity: number }> }) => void };
    };
  }
}

let paddleScript: Promise<void> | null = null;
let initializedPaddleToken: string | null = null;

function loadPaddle(): Promise<void> {
  if (window.Paddle) return Promise.resolve();
  if (paddleScript) return paddleScript;
  paddleScript = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Chargement de Paddle Checkout impossible.'));
    document.head.appendChild(script);
  });
  return paddleScript;
}

function getPaddleEndpoint(): string {
  return (
    import.meta.env.VITE_PADDLE_CHECKOUT_ENDPOINT ||
    import.meta.env.VITE_BILLING_CHECKOUT_ENDPOINT ||
    import.meta.env.VITE_STRIPE_CHECKOUT_ENDPOINT ||
    ''
  );
}

export async function creerSessionPaiement(seats: number, opts?: { companyId?: string; email?: string }): Promise<{ mode: 'paddle-link' | 'paddle-overlay' | 'demo'; url?: string }> {
  const s = clampSeats(seats);
  const endpoint = getPaddleEndpoint();
  if (endpoint) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: s, priceId: import.meta.env.VITE_PADDLE_PRICE_ID || DEFAULT_PADDLE_PRICE_ID, companyId: opts?.companyId, email: opts?.email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.url) throw new Error(data?.error || 'Impossible de générer le lien de paiement Paddle.');
    window.location.href = data.url;
    return { mode: 'paddle-link', url: data.url };
  }
  const token = import.meta.env.VITE_PADDLE_CLIENT_TOKEN ?? '';
  const priceId = import.meta.env.VITE_PADDLE_PRICE_ID || DEFAULT_PADDLE_PRICE_ID;
  if (!token) return { mode: 'demo' };
  await loadPaddle();
  if (!window.Paddle) throw new Error('Paddle Checkout indisponible.');
  if (!initializedPaddleToken) {
    window.Paddle.Initialize({ token, ...(token.startsWith('test_') ? { environment: 'sandbox' as const } : {}) });
    initializedPaddleToken = token;
  }
  window.Paddle.Checkout.open({ items: [{ priceId, quantity: s }] });
  return { mode: 'paddle-overlay' };
}

const DEFAULT_PADDLE_PRICE_ID = 'pri_01m8kzv8940a83jsfrysw1k9yk';

export function activerAbonnement(seats: number): Abonnement {
  const s = clampSeats(seats);
  const now = Date.now();
  const a: Abonnement = { seats: s, pricePerSeatEur: SEAT_PRICE_MONTHLY_EUR, statut: 'actif', dateDebut: now, prochaineFacturation: now + 30 * 86400000, montantMensuel: computeMonthlyTotal(s) };
  saveAbonnement(a);
  return a;
}

export function annulerAbonnement(): Abonnement {
  const a = getAbonnement();
  a.statut = 'annule';
  saveAbonnement(a);
  return a;
}
