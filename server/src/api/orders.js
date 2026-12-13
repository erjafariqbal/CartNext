import { Router } from 'express';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../database.js';
import { config } from '../config.js';
import { ah, HttpError, orderIdSchema, requireAuth, validate } from '../middleware.js';
import { cancelOrder, getOrderForUser, orderView, placeOrder, syncPayment } from '../services/orders.js';
import { verifyWebhookSignature } from '../services/cashfree.js';

export const ordersRouter = Router();
export const paymentsRouter = Router();

const listOrders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100');
const orderParam = z.object({ orderId: orderIdSchema });

// Slow down order spam from one account/IP.
const placeLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10, message: { error: 'Too many orders. Please wait a minute.' } });

ordersRouter.use(requireAuth);

ordersRouter.get('/', (req, res) => res.json(listOrders.all(req.user.id).map(orderView)));

ordersRouter.post('/', placeLimiter, validate(z.object({
  addressId: z.number().int().positive(),
  paymentMethod: z.enum(['CASHFREE', 'COD']),
  couponCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/).optional(),
})), ah(async (req, res) => {
  res.status(201).json(await placeOrder(req.user, req.body));
}));

ordersRouter.get('/:orderId', validate(orderParam, 'params'), (req, res) => {
  res.json(orderView(getOrderForUser(req.params.orderId, req.user.id)));
});

ordersRouter.post('/:orderId/cancel', validate(orderParam, 'params'), (req, res) => {
  res.json(orderView(cancelOrder(req.params.orderId, req.user.id)));
});

// ---- Payments ----
paymentsRouter.get('/config', (req, res) => {
  res.json({ cashfreeEnabled: config.cashfree.enabled, mode: 'sandbox' });
});

// Called by the browser after the Cashfree popup closes or after redirect. The server re-checks with Cashfree.
paymentsRouter.post('/verify', requireAuth, validate(z.object({ orderId: orderIdSchema })), ah(async (req, res) => {
  getOrderForUser(req.body.orderId, req.user.id); // ownership check
  const order = await syncPayment(req.body.orderId);
  res.json(orderView(order));
}));

// Cashfree server-to-server webhook. Needs CASHFREE_NOTIFY_URL pointing here through a public https tunnel.
paymentsRouter.post('/webhook', express.text({ type: '*/*', limit: '64kb' }), ah(async (req, res) => {
  const raw = typeof req.body === 'string' ? req.body : '';
  const ok = verifyWebhookSignature(raw, req.get('x-webhook-timestamp'), req.get('x-webhook-signature'));
  if (!ok) throw new HttpError(401, 'Invalid signature');

  let event;
  try { event = JSON.parse(raw); } catch { throw new HttpError(400, 'Invalid JSON'); }
  const orderId = event?.data?.order?.order_id;
  const eventId = `${event?.type}:${event?.data?.payment?.cf_payment_id ?? orderId}:${req.get('x-webhook-timestamp')}`;

  // Idempotency: ignore repeats of the same delivery.
  const fresh = db.prepare('INSERT OR IGNORE INTO webhook_events (id, type) VALUES (?, ?)').run(eventId, String(event?.type ?? '')).changes;
  if (fresh && orderIdSchema.safeParse(orderId).success) {
    // Don't trust the payload's status; fetch the order from Cashfree instead.
    await syncPayment(orderId);
  }
  res.json({ received: true });
}));
