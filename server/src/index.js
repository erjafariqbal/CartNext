import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import './database.js';
import authRoutes from './api/auth.js';
import productRoutes from './api/products.js';
import shopRoutes from './api/shop.js';
import { ordersRouter, paymentsRouter } from './api/orders.js';
import { errorHandler, notFound } from './middleware.js';
import { startPendingSweeper } from './services/orders.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback'); // only the local Vite proxy is trusted for client IPs

app.use(helmet());
app.use(cors({ origin: config.clientUrl, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], maxAge: 600 }));
app.use(rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

// The webhook needs the raw body for signature checks, so JSON parsing skips it.
const isWebhook = (req) => req.originalUrl.startsWith('/api/payments/webhook');
app.use(express.json({ limit: '20kb', type: (req) => !isWebhook(req) && /json/.test(req.headers['content-type'] || '') }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', cashfree: config.cashfree.enabled ? 'sandbox' : 'not configured' }));
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', ordersRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api', shopRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(config.port, '127.0.0.1', () => {
  console.log(`\n✅ API running on http://localhost:${config.port}/api`);
  console.log(`💳 Cashfree: ${config.cashfree.enabled ? 'sandbox keys loaded' : 'no keys in server/.env (Cash on Delivery only)'}\n`);
  startPendingSweeper();
});
