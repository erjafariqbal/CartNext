// All settings come from Cloudflare vars/secrets (wrangler.jsonc "vars", `wrangler secret put`, or .dev.vars locally).
// To add a new setting: add it to wrangler.jsonc (or as a secret), then read it here. Nothing else reads env directly.
import { HttpError } from './http.js';

const on = (v) => ['1', 'true', 'on', 'yes'].includes(String(v ?? '').toLowerCase());

export function getConfig(env, requestUrl) {
  const jwtSecret = env.JWT_SECRET || '';
  if (jwtSecret.length < 32) {
    console.error('[config] JWT_SECRET is missing or shorter than 32 characters');
    throw new HttpError(500, 'Server is not configured');
  }
  const cashfreeEnv = (env.CASHFREE_ENV || 'sandbox').toLowerCase();
  if (cashfreeEnv !== 'sandbox') {
    // Test project: never talk to the live Cashfree API.
    console.error('[config] CASHFREE_ENV must be "sandbox"');
    throw new HttpError(500, 'Server is not configured');
  }
  const appUrl = (env.APP_URL || (requestUrl ? new URL(requestUrl).origin : 'http://localhost:3000')).replace(/\/$/, '');
  return {
    appUrl,
    jwtSecret,
    jwtExpiresInSec: 24 * 60 * 60,
    // Feature switches. Flip in wrangler.jsonc (vars) and redeploy.
    features: {
      cashfree: on(env.CASHFREE_ENABLED) && Boolean(env.CASHFREE_APP_ID && env.CASHFREE_SECRET_KEY),
      cod: env.COD_ENABLED === undefined ? true : on(env.COD_ENABLED),
    },
    cashfree: {
      appId: env.CASHFREE_APP_ID || '',
      secretKey: env.CASHFREE_SECRET_KEY || '',
      baseUrl: 'https://sandbox.cashfree.com/pg',
      apiVersion: env.CASHFREE_API_VERSION || '2026-01-01',
      notifyUrl: env.CASHFREE_NOTIFY_URL || `${appUrl}/api/payments/webhook`,
    },
    shop: {
      freeDeliveryAbove: 499,
      deliveryFee: 40,
      maxQtyPerItem: 5,
      paymentWindowMinutes: 20,
    },
  };
}
