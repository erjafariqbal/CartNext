// Cashfree Payment Gateway, SANDBOX ONLY. Keys are Worker secrets and never reach the browser.
// Switched on by CASHFREE_ENABLED=true plus the CASHFREE_APP_ID / CASHFREE_SECRET_KEY secrets.
import { HttpError } from '../http.js';

async function call(cf, method, path, body) {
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
    console.error(`[cashfree] ${method} ${path} -> ${res.status}`, data?.code, data?.message);
    throw new HttpError(502, 'The payment gateway could not process this request. Please try again.');
  }
  return data;
}

export const cashfree = {
  id: 'CASHFREE',
  isEnabled: (cfg) => cfg.features.cashfree,

  // Create the gateway order. Returns what the browser needs to open the Cashfree popup.
  async start(cfg, { orderId, amount, user, phone }) {
    const cf = cfg.cashfree;
    const data = await call(cf, 'POST', '/orders', {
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
        return_url: `${cfg.appUrl}/order-confirmation?order_id=${orderId}`,
        // Cashfree only accepts https webhook URLs, so local runs skip it.
        ...(cf.notifyUrl.startsWith('https://') ? { notify_url: cf.notifyUrl } : {}),
      },
      order_expiry_time: new Date(Date.now() + cfg.shop.paymentWindowMinutes * 60000 + 60000).toISOString(),
      order_note: 'Test order from CartNest store',
    });
    return {
      providerOrderId: data.cf_order_id ? String(data.cf_order_id) : null,
      sessionId: data.payment_session_id,
      client: { paymentSessionId: data.payment_session_id, cashfreeMode: 'sandbox' },
    };
  },

  // Ask Cashfree (server to server) what happened. Never trust the browser's word for it.
  // Returns { state: 'PAID' | 'FAILED' | 'PENDING' | 'REVIEW', paymentId?, note? }
  async status(cfg, order) {
    const cf = cfg.cashfree;
    const cfOrder = await call(cf, 'GET', `/orders/${encodeURIComponent(order.id)}`);
    const payments = () => call(cf, 'GET', `/orders/${encodeURIComponent(order.id)}/payments`).catch(() => []);
    if (cfOrder.order_status === 'PAID') {
      if (Number(cfOrder.order_amount) !== order.total || cfOrder.order_currency !== 'INR') {
        console.error(`[payments] amount mismatch for ${order.id}: expected ${order.total}, got ${cfOrder.order_amount} ${cfOrder.order_currency}`);
        return { state: 'REVIEW', note: 'Payment amount mismatch. Needs manual review' };
      }
      const paid = (await payments()).find((p) => p.payment_status === 'SUCCESS');
      return { state: 'PAID', paymentId: paid?.cf_payment_id ? String(paid.cf_payment_id) : null, note: 'Payment received via Cashfree (sandbox)' };
    }
    if (['EXPIRED', 'TERMINATED'].includes(cfOrder.order_status)) return { state: 'FAILED', note: 'Payment window expired' };
    const latest = (await payments()).sort((a, b) => new Date(b.payment_time) - new Date(a.payment_time))[0];
    if (latest && ['FAILED', 'USER_DROPPED', 'CANCELLED', 'VOID'].includes(latest.payment_status)) {
      return { state: 'FAILED', note: latest.payment_message ? `Payment failed: ${latest.payment_message}`.slice(0, 200) : 'Payment failed' };
    }
    return { state: 'PENDING' };
  },

  // Webhook signature: base64(HMAC-SHA256(timestamp + rawBody, secretKey)), compared in constant time.
  async verifyWebhook(cfg, rawBody, timestamp, signature) {
    if (!cfg.features.cashfree || !rawBody || !timestamp || !signature) return false;
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(Date.now() - (ts < 1e12 ? ts * 1000 : ts)) > 10 * 60 * 1000) return false;
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(cfg.cashfree.secretKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(timestamp + rawBody));
    const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
    const got = String(signature);
    if (expected.length !== got.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i);
    return diff === 0;
  },
};
