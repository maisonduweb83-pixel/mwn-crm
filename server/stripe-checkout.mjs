import http from 'node:http';
import Stripe from 'stripe';

const PORT = Number(process.env.PORT || 4242);
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

if (!STRIPE_SECRET_KEY) {
  console.error('Missing STRIPE_SECRET_KEY. Set it in your server environment (never in frontend VITE_* vars).');
  process.exit(1);
}

const stripe = new Stripe(STRIPE_SECRET_KEY);

const SEAT_PRICE_EUR = Number(process.env.STRIPE_SEAT_PRICE_EUR || 69);
const SEAT_MIN = 1;
const SEAT_MAX = 500;
// Option A: single Stripe price configured for 1 seat, quantity = seats
const STRIPE_PRICE_SEAT = process.env.STRIPE_PRICE_SEAT || '';
// Option B fallback: legacy plan prices (deprecated)
const LEGACY_PRICE_BY_PLAN = {
  starter: process.env.STRIPE_PRICE_STARTER || '',
  pro: process.env.STRIPE_PRICE_PRO || '',
  entreprise: process.env.STRIPE_PRICE_ENTREPRISE || '',
};

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': FRONTEND_ORIGIN,
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(json);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function clampSeats(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 1;
  return Math.min(SEAT_MAX, Math.max(SEAT_MIN, Math.round(v)));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method !== 'POST' || req.url !== '/create-checkout-session') {
    return send(res, 404, { error: 'Not found' });
  }

  try {
    const body = await readBody(req);
    const seats = clampSeats(body.seats ?? (body.plan === 'starter' ? 6 : body.plan === 'pro' ? 15 : body.plan === 'entreprise' ? 20 : 1));

    let lineItems;
    if (STRIPE_PRICE_SEAT) {
      lineItems = [{ price: STRIPE_PRICE_SEAT, quantity: seats }];
    } else if (body.plan && LEGACY_PRICE_BY_PLAN[body.plan]) {
      // Legacy fallback for old clients; prefer STRIPE_PRICE_SEAT
      lineItems = [{ price: LEGACY_PRICE_BY_PLAN[body.plan], quantity: 1 }];
    } else {
      return send(res, 400, {
        error: 'Configuration Stripe incomplète. Définissez STRIPE_PRICE_SEAT (prix unitaire 1 siège/mois) côté serveur.',
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: lineItems,
      success_url: `${FRONTEND_ORIGIN}/#/direction?checkout=success`,
      cancel_url: `${FRONTEND_ORIGIN}/#/direction?checkout=cancel`,
      allow_promotion_codes: true,
      metadata: {
        seats: String(seats),
        pricePerSeatEur: String(SEAT_PRICE_EUR),
      },
    });

    return send(res, 200, { url: session.url, seats, amountMonthlyEur: seats * SEAT_PRICE_EUR });
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: 'Stripe checkout error' });
  }
});

server.listen(PORT, () => {
  console.log(`Stripe checkout server listening on http://localhost:${PORT}`);
});
