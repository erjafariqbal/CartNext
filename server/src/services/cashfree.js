// Cashfree Payment Gateway, SANDBOX ONLY. Keys come from server/.env and never reach the browser.
import crypto from 'node:crypto';
import { config } from '../config.js';
import { HttpError } from '../middleware.js';

const cf = config.cashfree;

async function call(method, path, body) {
  if (!cf.enabled) throw new HttpError(503, 'Online payment is not set up yet. Add Cashfree sandbox keys to server/.env');
  const res = await fetch(cf.baseUrl + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-version': cf.apiVersion,
      'x-client-id': cf.appId,
      'x-client-secret': cf.secretKey,
      'x-request-id': crypto.randomUUID(),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Log Cashfree's message on the server only.
    console.error(`[cashfree] ${method} ${path} -> ${res.status}`, data?.code, data?.message);
    throw new HttpError(502, 'The payment gateway could not process this request. Please try again.');
  }
  return data;
}

export function createCashfreeOrder({ orderId, amount, user, phone }) {
  const body = {
    order_id: orderId,
    order_amount: amount,
    order_currency: 'INR',
    customer_details: {
      customer_id: `user_${user.id}`,
      customer_name: user.name.slice(0, 100),
      customer_email: user.email,
      customer_phone: phone,
    },
    order_meta: {
      return_url: `${config.clientUrl}/order-confirmation?order_id=${orderId}`,
      ...(cf.notifyUrl ? { notify_url: cf.notifyUrl } : {}),
    },
    order_expiry_time: new Date(Date.now() + config.shop.paymentWindowMinutes * 60000 + 60000).toISOString(),
    order_note: 'Test order from local CartNest store',
  };
  return call('POST', '/orders', body);
}

export const fetchCashfreeOrder = (orderId) => call('GET', `/orders/${encodeURIComponent(orderId)}`);
export const fetchCashfreePayments = (orderId) => call('GET', `/orders/${encodeURIComponent(orderId)}/payments`);

// Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secretKey)), compared in constant time.
export function verifyWebhookSignature(rawBody, timestamp, signature) {
  if (!cf.enabled || !rawBody || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  // Reject very old or future-dated deliveries to limit replay.
  if (!Number.isFinite(ts) || Math.abs(Date.now() - (ts < 1e12 ? ts * 1000 : ts)) > 10 * 60 * 1000) return false;
  const expected = crypto.createHmac('sha256', cf.secretKey).update(timestamp + rawBody).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
