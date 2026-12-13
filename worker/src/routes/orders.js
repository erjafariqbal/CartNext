import { Hono } from 'hono';
import { z } from 'zod';
import { HttpError, parse, jsonBody, orderIdSchema, clientIp } from '../http.js';
import { requireAuth } from '../auth.js';
import { rateLimit } from '../services/ratelimit.js';
import { cancelOrder, getOrderForUser, listOrders, orderView, placeOrder, syncPayment } from '../services/orders.js';
import { enabledMethods, getProvider, methodIds } from '../payments/index.js';
import { run } from '../db.js';

export const orders = new Hono();
export const payments = new Hono();

const orderParam = z.object({ orderId: orderIdSchema });

orders.use('*', requireAuth);

orders.get('/', async (c) => c.json(await listOrders(c.env.DB, c.get('user').id)));

orders.post('/', async (c) => {
  // Slow down order spam: 10 per minute per account.
  await rateLimit(c.env.DB, `order:${c.get('user').id}`, 10, 60, 'Too many orders. Please wait a minute.');
  const body = parse(z.object({
    addressId: z.number().int().positive(),
    paymentMethod: z.enum(methodIds),
    couponCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/).optional(),
  }), await jsonBody(c));
  return c.json(await placeOrder(c.env.DB, c.get('cfg'), c.get('user'), body), 201);
});

orders.get('/:orderId', async (c) => {
  const { orderId } = parse(orderParam, c.req.param());
  return c.json(await orderView(c.env.DB, await getOrderForUser(c.env.DB, orderId, c.get('user').id)));
});

orders.post('/:orderId/cancel', async (c) => {
  const { orderId } = parse(orderParam, c.req.param());
  return c.json(await orderView(c.env.DB, await cancelOrder(c.env.DB, orderId, c.get('user').id)));
});

// ---- Payments ----
payments.get('/config', (c) => {
  const cfg = c.get('cfg');
  return c.json({ methods: enabledMethods(cfg), cashfreeEnabled: cfg.features.cashfree, codEnabled: cfg.features.cod, mode: 'sandbox' });
});

// Called by the browser after the payment popup closes or after redirect. The server re-checks with the provider.
payments.post('/verify', requireAuth, async (c) => {
  const { orderId } = parse(z.object({ orderId: orderIdSchema }), await jsonBody(c));
  const db = c.env.DB;
  await getOrderForUser(db, orderId, c.get('user').id); // ownership check
  return c.json(await orderView(db, await syncPayment(db, c.get('cfg'), orderId)));
});

// Cashfree server-to-server webhook: https://<your-site>/api/payments/webhook
payments.post('/webhook', async (c) => {
  await rateLimit(c.env.DB, `webhook:${clientIp(c)}`, 120, 60, 'Too many requests');
  const cfg = c.get('cfg');
  const raw = await c.req.text();
  if (raw.length > 64 * 1024) throw new HttpError(413, 'Request body too large');
  const ts = c.req.header('x-webhook-timestamp');
  if (!(await getProvider('CASHFREE').verifyWebhook(cfg, raw, ts, c.req.header('x-webhook-signature')))) {
    throw new HttpError(401, 'Invalid signature');
  }
  let event;
  try { event = JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid JSON'); }
  const orderId = event?.data?.order?.order_id;
  const eventId = `${event?.type}:${event?.data?.payment?.cf_payment_id ?? orderId}:${ts}`;
  // Idempotency: ignore repeats of the same delivery.
  const { changes } = await run(c.env.DB, 'INSERT OR IGNORE INTO webhook_events (id, type) VALUES (?, ?)', eventId, String(event?.type ?? ''));
  if (changes && orderIdSchema.safeParse(orderId).success) {
    // Don't trust the payload's status; ask Cashfree instead.
    await syncPayment(c.env.DB, cfg, orderId);
  }
  return c.json({ received: true });
});
