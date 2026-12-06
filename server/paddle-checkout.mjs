import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 4242);
const PADDLE_API_KEY = process.env.PADDLE_API_KEY || '';
const PADDLE_PRICE_ID = process.env.PADDLE_PRICE_ID || 'pri_01m8kzv8940a83jsfrysw1k9yk';
const PADDLE_ENV = (process.env.PADDLE_ENVIRONMENT || 'sandbox').toLowerCase() === 'production' ? 'production' : 'sandbox';
const PADDLE_API_BASE = PADDLE_ENV === 'production' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com';
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const PADDLE_WEBHOOK_SECRET = process.env.PADDLE_WEBHOOK_SECRET || '';
const PB_URL = (process.env.POCKETBASE_URL || 'http://127.0.0.1:8090').replace(/\/$/, '');
const PB_SUPERUSER_TOKEN = process.env.PB_SUPERUSER_TOKEN || '';

if (!PADDLE_API_KEY) {
  console.error('Missing PADDLE_API_KEY. Set it in your server environment (never in frontend VITE_* vars).');
  process.exit(1);
}

const SEAT_MIN = 1;
const SEAT_MAX = 500;
const SEAT_PRICE_EUR = Number(process.env.SEAT_PRICE_EUR || 69);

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

function verifyPaddleSignature(rawBody, signatureHeader) {
  if (!PADDLE_WEBHOOK_SECRET || !signatureHeader) return false;
  const parts = Object.fromEntries(signatureHeader.split(';').map((part) => part.trim().split('=')));
  const timestamp = parts.ts;
  const signature = parts.h1;
  if (!timestamp || !signature) return false;
  const signedPayload = `${timestamp}:${rawBody}`;
  const expected = crypto.createHmac('sha256', PADDLE_WEBHOOK_SECRET).update(signedPayload).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

async function updatePocketBaseCompany(companyId, payload) {
  if (!companyId || !PB_SUPERUSER_TOKEN) return { ok: false, reason: 'PB_SUPERUSER_TOKEN manquant' };
  const response = await fetch(`${PB_URL}/api/collections/companies/records/${encodeURIComponent(companyId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${PB_SUPERUSER_TOKEN}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`PocketBase update failed (${response.status}): ${text.slice(0, 200)}`);
  }
  return { ok: true };
}

function clampSeats(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 1;
  return Math.min(SEAT_MAX, Math.max(SEAT_MIN, Math.round(v)));
}

async function createPaddlePaymentLink({ seats, companyId, email }) {
  const response = await fetch(`${PADDLE_API_BASE}/transactions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PADDLE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [{ price_id: PADDLE_PRICE_ID, quantity: seats }],
      collection_mode: 'automatic',
      ...(email ? { customer: { email } } : {}),
      custom_data: {
        seats: String(seats),
        pricePerSeatEur: String(SEAT_PRICE_EUR),
        source: 'maison-du-web-numerique',
        ...(companyId ? { companyId: String(companyId) } : {}),
      },
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = payload?.error?.detail || payload?.error?.code || `Paddle API error ${response.status}`;
    throw new Error(msg);
  }

  const url = payload?.data?.checkout?.url;
  if (!url) throw new Error("Paddle n'a pas retourné d'URL de checkout.");
  return { url, transactionId: payload?.data?.id };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method === 'POST' && req.url === '/paddle/webhook') {
    if (!PADDLE_WEBHOOK_SECRET) {
      return send(res, 503, { error: 'Webhook Paddle non configuré côté serveur.' });
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString('utf8');
    const signature = req.headers['paddle-signature'];
    if (!signature || !verifyPaddleSignature(rawBody, signature)) {
      return send(res, 401, { error: 'Signature Paddle invalide.' });
    }
    try {
      const event = JSON.parse(rawBody || '{}');
      const eventType = String(event.event_type ?? '');
      const data = event.data ?? {};
      const customData = data.custom_data ?? {};
      const companyId = String(customData.companyId ?? customData.company_id ?? '');
      const seats = Number(customData.seats ?? data.items?.[0]?.quantity ?? 1);
      const status = String(data.status ?? '');
      const transactionId = String(data.id ?? '');
      const customerId = String(data.customer_id ?? '');
      const subscriptionId = String(data.subscription_id ?? '');
      const activeStatuses = new Set(['active', 'trialing']);
      const canceledStatuses = new Set(['canceled', 'paused', 'inactive']);
      const isActive = activeStatuses.has(status);
      const isCanceled = canceledStatuses.has(status);

      if (companyId && (isActive || isCanceled)) {
        const now = Date.now();
        await updatePocketBaseCompany(companyId, {
          subscriptionSeats: Number.isFinite(seats) ? seats : 1,
          seats: Number.isFinite(seats) ? seats : 1,
          subscriptionStatus: isCanceled ? 'annule' : 'actif',
          monthlyTotal: (Number.isFinite(seats) ? seats : 1) * SEAT_PRICE_EUR,
          subscriptionStart: now,
          nextBillingAt: now + 30 * 86400000,
          paddleCustomerId: customerId,
          paddleSubscriptionId: subscriptionId,
          paddleTransactionId: transactionId,
          billingUpdatedAt: now,
        });
      }
      console.log(JSON.stringify({ provider: 'paddle', eventType, companyId: companyId || null, status }));
      return send(res, 200, { ok: true });
    } catch (error) {
      console.error(error);
      return send(res, 500, { error: error instanceof Error ? error.message : 'Webhook Paddle indisponible.' });
    }
  }
  if (req.method !== 'POST' || req.url !== '/create-checkout-session') {
    return send(res, 404, { error: 'Not found' });
  }

  try {
    const body = await readBody(req);
    const seats = clampSeats(body.seats ?? 1);
    const companyId = typeof body.companyId === 'string' ? body.companyId : undefined;
    const email = typeof body.email === 'string' ? body.email : undefined;
    const { url, transactionId } = await createPaddlePaymentLink({ seats, companyId, email });
    return send(res, 200, { url, seats, amountMonthlyEur: seats * SEAT_PRICE_EUR, transactionId, provider: 'paddle' });
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: err instanceof Error ? err.message : 'Paddle checkout error' });
  }
});

server.listen(PORT, () => {
  console.log(`Paddle checkout server (${PADDLE_ENV}) listening on http://localhost:${PORT}`);
  console.log(`Price ID: ${PADDLE_PRICE_ID}`);
  console.log(`Webhook: http://localhost:${PORT}/paddle/webhook`);
});
