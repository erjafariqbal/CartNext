import { Hono } from 'hono';
import { z } from 'zod';
import { HttpError, parse, jsonBody, clientIp } from '../http.js';
import { first, run } from '../db.js';
import { requireAuth, signToken } from '../auth.js';
import { hashPassword, verifyPassword } from '../services/password.js';
import { rateLimit } from '../services/ratelimit.js';

const r = new Hono();

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
// Per-IP limit on login/register/password change: 20 per 15 minutes.
const authLimit = (c) => rateLimit(c.env.DB, `auth:${clientIp(c)}`, 20, 15 * 60, 'Too many attempts. Please wait 15 minutes and try again.');

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));
const password = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/\d/, 'Password must contain a number');
const name = z.string().trim().min(2, 'Name is too short').max(60).regex(/^[\p{L} .'-]+$/u, 'Name has invalid characters');
const phone = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');

const registerSchema = z.object({ name, email, password, phone: phone.optional().or(z.literal('')) });
const loginSchema = z.object({ email, password: z.string().min(1).max(200) });
const profileSchema = z.object({ name: name.optional(), phone: phone.optional().or(z.literal('')) });
const passwordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone || '', created_at: u.created_at });
const byId = (db, id) => first(db, 'SELECT * FROM users WHERE id = ?', id);

r.post('/register', async (c) => {
  await authLimit(c);
  const { name, email, password, phone } = parse(registerSchema, await jsonBody(c));
  const db = c.env.DB;
  if (await first(db, 'SELECT 1 FROM users WHERE email = ?', email)) {
    throw new HttpError(409, 'An account with this email already exists. Please log in.');
  }
  const { last_row_id } = await run(db, 'INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
    name, email, phone || null, await hashPassword(password));
  const user = await byId(db, last_row_id);
  return c.json({ token: await signToken(c, user), user: publicUser(user) }, 201);
});

r.post('/login', async (c) => {
  await authLimit(c);
  const { email, password } = parse(loginSchema, await jsonBody(c));
  const db = c.env.DB;
  const user = await first(db, 'SELECT * FROM users WHERE email = ?', email);
  const generic = new HttpError(401, 'Incorrect email or password');

  if (!user) {
    await verifyPassword(password, null); // same timing as a wrong password
    throw generic;
  }
  if (user.locked_until && new Date(user.locked_until + 'Z') > new Date()) {
    throw new HttpError(429, `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`);
  }
  if (!(await verifyPassword(password, user.password_hash))) {
    await run(db, `UPDATE users SET failed_logins = failed_logins + 1,
      locked_until = CASE WHEN failed_logins + 1 >= ? THEN datetime('now', ?) ELSE locked_until END WHERE id = ?`,
      MAX_FAILED, `+${LOCK_MINUTES} minutes`, user.id);
    throw generic;
  }
  await run(db, 'UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?', user.id);
  return c.json({ token: await signToken(c, user), user: publicUser(user) });
});

r.get('/profile', requireAuth, (c) => c.json(publicUser(c.get('user'))));

r.put('/profile', requireAuth, async (c) => {
  const body = parse(profileSchema, await jsonBody(c));
  const id = c.get('user').id;
  await run(c.env.DB, 'UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone) WHERE id = ?',
    body.name ?? null, body.phone === undefined ? null : body.phone, id);
  return c.json(publicUser(await byId(c.env.DB, id)));
});

r.put('/password', requireAuth, async (c) => {
  await authLimit(c);
  const body = parse(passwordSchema, await jsonBody(c));
  const db = c.env.DB;
  const user = await byId(db, c.get('user').id);
  if (!(await verifyPassword(body.currentPassword, user.password_hash))) throw new HttpError(400, 'Current password is incorrect');
  await run(db, 'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', await hashPassword(body.newPassword), user.id);
  const fresh = await byId(db, user.id);
  return c.json({ token: await signToken(c, fresh), message: 'Password changed. Other devices have been logged out.' });
});

// Invalidate every token issued so far (log out everywhere).
r.post('/logout-all', requireAuth, async (c) => {
  await run(c.env.DB, 'UPDATE users SET token_version = token_version + 1 WHERE id = ?', c.get('user').id);
  return c.json({ success: true });
});

export default r;
