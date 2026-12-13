import { sign, verify } from 'hono/jwt';
import { HttpError } from './http.js';
import { first } from './db.js';

export function signToken(c, user) {
  const cfg = c.get('cfg');
  const now = Math.floor(Date.now() / 1000);
  return sign({ sub: String(user.id), v: user.token_version, iat: now, exp: now + cfg.jwtExpiresInSec }, cfg.jwtSecret, 'HS256');
}

// Middleware: needs "Authorization: Bearer <token>". token_version lets "log out of all devices" revoke old tokens.
export async function requireAuth(c, next) {
  const [scheme, token] = (c.req.header('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in to continue');
  let user;
  try {
    const payload = await verify(token, c.get('cfg').jwtSecret, 'HS256');
    user = await first(c.env.DB, 'SELECT id, name, email, phone, token_version, created_at FROM users WHERE id = ?', Number(payload.sub));
    if (!user || user.token_version !== payload.v) throw new Error('stale');
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again');
  }
  c.set('user', user);
  await next();
}
