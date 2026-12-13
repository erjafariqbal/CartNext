import 'dotenv/config';
import crypto from 'node:crypto';

const env = process.env;

let jwtSecret = env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.includes('change-this')) {
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set to a random string of at least 32 characters');
  }
  // Local fallback: a random secret per run. Everyone is logged out when the API restarts.
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('⚠️  JWT_SECRET is missing or weak in server/.env. Using a temporary secret (logins reset on restart).');
}

const cashfreeEnv = (env.CASHFREE_ENV || 'sandbox').toLowerCase();
if (cashfreeEnv !== 'sandbox') {
  // This project is for testing only. Refuse to talk to the live Cashfree API.
  throw new Error('CASHFREE_ENV must be "sandbox". Production payments are disabled in this test project.');
}

export const config = {
  port: Number(env.PORT) || 5001,
  isProd: env.NODE_ENV === 'production',
  clientUrl: (env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, ''),
  dbFile: env.DB_FILE || new URL('../data/shop.db', import.meta.url).pathname,
  jwtSecret,
  jwtExpiresIn: '1d',
  cashfree: {
    appId: env.CASHFREE_APP_ID || '',
    secretKey: env.CASHFREE_SECRET_KEY || '',
    baseUrl: 'https://sandbox.cashfree.com/pg',
    apiVersion: env.CASHFREE_API_VERSION || '2026-01-01',
    // Optional: a public https URL that forwards to /api/payments/webhook (e.g. an ngrok tunnel).
    notifyUrl: env.CASHFREE_NOTIFY_URL || '',
    get enabled() { return Boolean(this.appId && this.secretKey); },
  },
  shop: {
    freeDeliveryAbove: 499,
    deliveryFee: 40,
    maxQtyPerItem: 5,
    paymentWindowMinutes: 20,
  },
};
