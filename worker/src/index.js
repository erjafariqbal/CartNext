// CartNest API on Cloudflare Workers. The same Worker also serves the React site (client/dist)
// through Workers Static Assets, so the site and /api share one address (no CORS needed).
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { getConfig } from './config.js';
import { HttpError } from './http.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import shopRoutes from './routes/shop.js';
import { orders, payments } from './routes/orders.js';
import { sweepPendingOrders } from './services/orders.js';
import { cleanupRateLimits } from './services/ratelimit.js';

const app = new Hono();

app.use('/api/*', secureHeaders());
app.use('/api/*', async (c, next) => {
  c.set('cfg', getConfig(c.env, c.req.url));
  await next();
});
// 20 KB request bodies, except the payment webhook (checked in its handler).
app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/payments/webhook')) return next();
  return bodyLimit({ maxSize: 20 * 1024, onError: (cc) => cc.json({ error: 'Request body too large' }, 413) })(c, next);
});

app.get('/api/health', (c) => c.json({ status: 'ok', cashfree: c.get('cfg').features.cashfree ? 'sandbox' : 'off' }));
app.route('/api/auth', authRoutes);
app.route('/api/products', productRoutes);
app.route('/api/orders', orders);
app.route('/api/payments', payments);
app.route('/api', shopRoutes);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  const status = err instanceof HttpError ? err.status : 500;
  if (status >= 500) console.error('[error]', c.req.method, c.req.path, err);
  // Never leak stack traces or internal messages to the browser.
  return c.json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message }, status);
});

export default {
  fetch: app.fetch,
  // Cron Trigger (wrangler.jsonc "triggers"): expire unpaid orders, tidy rate-limit rows.
  async scheduled(event, env, ctx) {
    const cfg = getConfig(env);
    ctx.waitUntil(Promise.all([sweepPendingOrders(env.DB, cfg), cleanupRateLimits(env.DB)]));
  },
};
