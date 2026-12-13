import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../database.js';
import { ah, HttpError, requireAuth, signToken, validate } from '../middleware.js';

const r = Router();

// Brute-force protection: per-IP limit on login/register, plus per-account lockout below.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait 15 minutes and try again.' },
});

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
// Pre-computed hash so unknown emails take as long as wrong passwords (no user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));
const password = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/\d/, 'Password must contain a number');
const name = z.string().trim().min(2, 'Name is too short').max(60).regex(/^[\p{L} .'-]+$/u, 'Name has invalid characters');
const phone = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');

const registerSchema = z.object({ name, email, password, phone: phone.optional().or(z.literal('')) });
const loginSchema = z.object({ email, password: z.string().min(1).max(200) });
const profileSchema = z.object({ name: name.optional(), phone: phone.optional().or(z.literal('')) });
const passwordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password });

const q = {
  byEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  byId: db.prepare('SELECT * FROM users WHERE id = ?'),
  insert: db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)'),
  fail: db.prepare(`UPDATE users SET failed_logins = failed_logins + 1,
    locked_until = CASE WHEN failed_logins + 1 >= ? THEN datetime('now', ?) ELSE locked_until END WHERE id = ?`),
  ok: db.prepare('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?'),
  profile: db.prepare('UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone) WHERE id = ?'),
  setPassword: db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?'),
  bumpVersion: db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?'),
};

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone || '', created_at: u.created_at });

r.post('/register', authLimiter, validate(registerSchema), ah(async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (q.byEmail.get(email)) throw new HttpError(409, 'An account with this email already exists. Please log in.');
  const hash = await bcrypt.hash(password, 12);
  const { lastInsertRowid } = q.insert.run(name, email, phone || null, hash);
  const user = q.byId.get(Number(lastInsertRowid));
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

r.post('/login', authLimiter, validate(loginSchema), ah(async (req, res) => {
  const { email, password } = req.body;
  const user = q.byEmail.get(email);
  const generic = new HttpError(401, 'Incorrect email or password');

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw generic;
  }
  if (user.locked_until && new Date(user.locked_until + 'Z') > new Date()) {
    throw new HttpError(429, `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`);
  }
  if (!(await bcrypt.compare(password, user.password_hash))) {
    q.fail.run(MAX_FAILED, `+${LOCK_MINUTES} minutes`, user.id);
    throw generic;
  }
  q.ok.run(user.id);
  res.json({ token: signToken(user), user: publicUser(user) });
}));

r.get('/profile', requireAuth, (req, res) => res.json(publicUser(req.user)));

r.put('/profile', requireAuth, validate(profileSchema), (req, res) => {
  q.profile.run(req.body.name ?? null, req.body.phone === undefined ? null : req.body.phone, req.user.id);
  res.json(publicUser(q.byId.get(req.user.id)));
});

r.put('/password', requireAuth, authLimiter, validate(passwordSchema), ah(async (req, res) => {
  const user = q.byId.get(req.user.id);
  if (!(await bcrypt.compare(req.body.currentPassword, user.password_hash))) throw new HttpError(400, 'Current password is incorrect');
  q.setPassword.run(await bcrypt.hash(req.body.newPassword, 12), user.id);
  const fresh = q.byId.get(user.id);
  res.json({ token: signToken(fresh), message: 'Password changed. Other devices have been logged out.' });
}));

// Invalidate every token issued so far (log out everywhere).
r.post('/logout-all', requireAuth, (req, res) => {
  q.bumpVersion.run(req.user.id);
  res.json({ success: true });
});

export default r;
