import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from './config.js';
import { db } from './database.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Wrap async route handlers so thrown errors reach the error handler.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), v: user.token_version }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

const findUser = db.prepare('SELECT id, name, email, phone, token_version, created_at FROM users WHERE id = ?');

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'Please log in to continue'));
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    const user = findUser.get(Number(payload.sub));
    // token_version lets "log out of all devices" invalidate old tokens.
    if (!user || user.token_version !== payload.v) throw new Error('stale');
    req.user = user;
    next();
  } catch {
    next(new HttpError(401, 'Your session has expired. Please log in again'));
  }
}

// Validate req.body / req.query / req.params with a zod schema.
export const validate = (schema, where = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[where]);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    return next(new HttpError(400, field ? `${field}: ${issue.message}` : issue.message));
  }
  if (where === 'query') req.validQuery = result.data;
  else req[where] = result.data;
  next();
};

export const productId = z.string().regex(/^[a-z]{3}-\d{2}$/, 'Invalid product id');
export const orderIdSchema = z.string().regex(/^ORD[A-Z0-9]{10,20}$/, 'Invalid order id');

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', req.method, req.originalUrl, err);
  // Never leak stack traces or internal messages to the browser.
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
}
