// Cart, wishlist, addresses and coupons. Every route here needs a logged-in user.
import { Hono } from 'hono';
import { z } from 'zod';
import { HttpError, parse, jsonBody, productId } from '../http.js';
import { all, first, run } from '../db.js';
import { requireAuth } from '../auth.js';
import { priceSummary } from '../services/pricing.js';
import { productView } from './products.js';

const r = new Hono();
r.use('*', requireAuth);

const MAX = 5; // keep in step with config.shop.maxQtyPerItem
const product = (db, id) => first(db, 'SELECT * FROM products WHERE id = ?', id);
const cart = (c, coupon) => priceSummary(c.env.DB, c.get('cfg').shop, c.get('user').id, coupon);
const addresses = (db, userId) => all(db, 'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', userId);
const couponQuery = z.object({ coupon: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/).optional() });
const pidParam = z.object({ productId });

// ---- Cart ----
r.get('/cart', async (c) => c.json(await cart(c, parse(couponQuery, c.req.query()).coupon)));

r.post('/cart', async (c) => {
  const { productId: id, quantity } = parse(z.object({ productId, quantity: z.number().int().min(1).max(MAX).default(1) }), await jsonBody(c));
  const db = c.env.DB;
  const uid = c.get('user').id;
  const p = await product(db, id);
  if (!p) throw new HttpError(404, 'Product not found');
  if (p.stock === 0) throw new HttpError(409, 'Sorry, this item is out of stock');
  const existing = await first(db, 'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?', uid, id);
  const wanted = (existing && !existing.saved_for_later ? existing.quantity : 0) + quantity;
  const qty = Math.min(wanted, p.stock, MAX);
  await run(db, `INSERT INTO cart_items (user_id, product_id, quantity, saved_for_later) VALUES (?, ?, ?, 0)
    ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = excluded.quantity, saved_for_later = 0, added_at = datetime('now')`, uid, id, qty);
  const message = qty < wanted ? `Only ${Math.min(p.stock, MAX)} of this item can be added` : 'Added to your cart';
  return c.json({ ...(await cart(c)), message });
});

r.patch('/cart/:productId', async (c) => {
  const { productId: id } = parse(pidParam, c.req.param());
  const body = parse(z.object({ quantity: z.number().int().min(1).max(MAX).optional(), savedForLater: z.boolean().optional() }), await jsonBody(c));
  const db = c.env.DB;
  const uid = c.get('user').id;
  const line = await first(db, 'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?', uid, id);
  if (!line) throw new HttpError(404, 'Item is not in your cart');
  const p = await product(db, id);
  const setQty = (q) => run(db, 'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?', q, uid, id);
  if (body.quantity !== undefined) {
    if (body.quantity > p.stock) throw new HttpError(409, p.stock ? `Only ${p.stock} left in stock` : 'This item is out of stock');
    await setQty(body.quantity);
  }
  if (body.savedForLater !== undefined) {
    if (!body.savedForLater && p.stock === 0) throw new HttpError(409, 'This item is out of stock');
    if (!body.savedForLater && line.quantity > p.stock) await setQty(p.stock);
    await run(db, 'UPDATE cart_items SET saved_for_later = ? WHERE user_id = ? AND product_id = ?', body.savedForLater ? 1 : 0, uid, id);
  }
  return c.json(await cart(c));
});

r.delete('/cart/:productId', async (c) => {
  const { productId: id } = parse(pidParam, c.req.param());
  await run(c.env.DB, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', c.get('user').id, id);
  return c.json(await cart(c));
});

r.delete('/cart', async (c) => {
  await run(c.env.DB, 'DELETE FROM cart_items WHERE user_id = ? AND saved_for_later = 0', c.get('user').id);
  return c.json(await cart(c));
});

// ---- Wishlist ----
r.get('/wishlist', async (c) => {
  const rows = await all(c.env.DB, 'SELECT p.* FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ? ORDER BY w.added_at DESC', c.get('user').id);
  return c.json(rows.map(productView));
});

r.post('/wishlist', async (c) => {
  const { productId: id } = parse(z.object({ productId }), await jsonBody(c));
  if (!(await product(c.env.DB, id))) throw new HttpError(404, 'Product not found');
  await run(c.env.DB, 'INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)', c.get('user').id, id);
  return c.json({ success: true }, 201);
});

r.delete('/wishlist/:productId', async (c) => {
  const { productId: id } = parse(pidParam, c.req.param());
  await run(c.env.DB, 'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', c.get('user').id, id);
  return c.json({ success: true });
});

// ---- Addresses ----
const addressSchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  line1: z.string().trim().min(5, 'Address is too short').max(150),
  line2: z.string().trim().max(150).optional().default(''),
  landmark: z.string().trim().max(80).optional().default(''),
  city: z.string().trim().min(2).max(60).regex(/^[\p{L} .-]+$/u, 'City has invalid characters'),
  state: z.string().trim().min(2).max(60).regex(/^[\p{L} &.-]+$/u, 'State has invalid characters'),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode'),
  type: z.enum(['HOME', 'WORK']).default('HOME'),
});
const idParam = z.object({ id: z.coerce.number().int().positive() });

r.get('/addresses', async (c) => c.json(await addresses(c.env.DB, c.get('user').id)));

r.post('/addresses', async (c) => {
  const a = parse(addressSchema, await jsonBody(c));
  const db = c.env.DB;
  const uid = c.get('user').id;
  const { n } = await first(db, 'SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?', uid);
  if (n >= 10) throw new HttpError(400, 'You can save up to 10 addresses');
  const { last_row_id } = await run(db, `INSERT INTO addresses (user_id, name, phone, line1, line2, landmark, city, state, pincode, type, is_default)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`, uid, a.name, a.phone, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode, a.type, n === 0 ? 1 : 0);
  return c.json({ id: last_row_id, addresses: await addresses(db, uid) }, 201);
});

r.put('/addresses/:id', async (c) => {
  const { id } = parse(idParam, c.req.param());
  const a = parse(addressSchema, await jsonBody(c));
  const uid = c.get('user').id;
  const { changes } = await run(c.env.DB, `UPDATE addresses SET name=?, phone=?, line1=?, line2=?, landmark=?, city=?, state=?, pincode=?, type=?
    WHERE id = ? AND user_id = ?`, a.name, a.phone, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode, a.type, id, uid);
  if (!changes) throw new HttpError(404, 'Address not found');
  return c.json(await addresses(c.env.DB, uid));
});

r.post('/addresses/:id/default', async (c) => {
  const { id } = parse(idParam, c.req.param());
  const db = c.env.DB;
  const uid = c.get('user').id;
  if (!(await first(db, 'SELECT 1 FROM addresses WHERE id = ? AND user_id = ?', id, uid))) throw new HttpError(404, 'Address not found');
  await db.batch([
    db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(uid),
    db.prepare('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?').bind(id, uid),
  ]);
  return c.json(await addresses(db, uid));
});

r.delete('/addresses/:id', async (c) => {
  const { id } = parse(idParam, c.req.param());
  const uid = c.get('user').id;
  if (!(await run(c.env.DB, 'DELETE FROM addresses WHERE id = ? AND user_id = ?', id, uid)).changes) throw new HttpError(404, 'Address not found');
  return c.json(await addresses(c.env.DB, uid));
});

// ---- Coupons ----
r.get('/coupons', async (c) => {
  const now = new Date();
  const rows = await all(c.env.DB, `SELECT code, description, type, value, max_discount, min_order, categories, first_order_only, expires_at
    FROM coupons WHERE active = 1 ORDER BY min_order`);
  return c.json(rows.map((x) => ({
    ...x,
    categories: x.categories ? JSON.parse(x.categories) : null,
    first_order_only: Boolean(x.first_order_only),
    expired: x.expires_at ? new Date(x.expires_at) < now : false,
  })));
});

export default r;
