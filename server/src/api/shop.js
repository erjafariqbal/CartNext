// Cart, wishlist, addresses and coupons. Every route here needs a logged-in user.
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../database.js';
import { config } from '../config.js';
import { HttpError, productId, requireAuth, validate } from '../middleware.js';
import { priceSummary } from '../services/pricing.js';
import { productView } from './products.js';

const r = Router();
r.use(requireAuth);

const q = {
  product: db.prepare('SELECT * FROM products WHERE id = ?'),
  line: db.prepare('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?'),
  upsert: db.prepare(`INSERT INTO cart_items (user_id, product_id, quantity, saved_for_later) VALUES (?, ?, ?, 0)
    ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = excluded.quantity, saved_for_later = 0, added_at = datetime('now')`),
  setQty: db.prepare('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?'),
  setSaved: db.prepare('UPDATE cart_items SET saved_for_later = ? WHERE user_id = ? AND product_id = ?'),
  remove: db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?'),
  clear: db.prepare('DELETE FROM cart_items WHERE user_id = ? AND saved_for_later = 0'),
  wish: db.prepare(`SELECT p.* FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ? ORDER BY w.added_at DESC`),
  wishAdd: db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)'),
  wishDel: db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?'),
  addresses: db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC'),
  addressCount: db.prepare('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?'),
  addrInsert: db.prepare(`INSERT INTO addresses (user_id, name, phone, line1, line2, landmark, city, state, pincode, type, is_default)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`),
  addrUpdate: db.prepare(`UPDATE addresses SET name=?, phone=?, line1=?, line2=?, landmark=?, city=?, state=?, pincode=?, type=?
    WHERE id = ? AND user_id = ?`),
  addrDelete: db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?'),
  addrClearDefault: db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?'),
  addrSetDefault: db.prepare('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?'),
  coupons: db.prepare(`SELECT code, description, type, value, max_discount, min_order, categories, first_order_only, expires_at
    FROM coupons WHERE active = 1 ORDER BY min_order`),
};

const MAX = config.shop.maxQtyPerItem;
const cart = (req, coupon) => priceSummary(req.user.id, coupon);
const couponQuery = z.object({ coupon: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/).optional() });

// ---- Cart ----
r.get('/cart', validate(couponQuery, 'query'), (req, res) => res.json(cart(req, req.validQuery.coupon)));

r.post('/cart', validate(z.object({ productId, quantity: z.number().int().min(1).max(MAX).default(1) })), (req, res) => {
  const { productId: id, quantity } = req.body;
  const p = q.product.get(id);
  if (!p) throw new HttpError(404, 'Product not found');
  if (p.stock === 0) throw new HttpError(409, 'Sorry, this item is out of stock');
  const existing = q.line.get(req.user.id, id);
  const wanted = (existing && !existing.saved_for_later ? existing.quantity : 0) + quantity;
  const qty = Math.min(wanted, p.stock, MAX);
  q.upsert.run(req.user.id, id, qty);
  const message = qty < wanted ? `Only ${Math.min(p.stock, MAX)} of this item can be added` : 'Added to your cart';
  res.json({ ...cart(req), message });
});

r.patch('/cart/:productId', validate(z.object({ productId }), 'params'),
  validate(z.object({ quantity: z.number().int().min(1).max(MAX).optional(), savedForLater: z.boolean().optional() })),
  (req, res) => {
    const line = q.line.get(req.user.id, req.params.productId);
    if (!line) throw new HttpError(404, 'Item is not in your cart');
    const p = q.product.get(req.params.productId);
    if (req.body.quantity !== undefined) {
      if (req.body.quantity > p.stock) throw new HttpError(409, p.stock ? `Only ${p.stock} left in stock` : 'This item is out of stock');
      q.setQty.run(req.body.quantity, req.user.id, p.id);
    }
    if (req.body.savedForLater !== undefined) {
      if (!req.body.savedForLater && p.stock === 0) throw new HttpError(409, 'This item is out of stock');
      if (!req.body.savedForLater && line.quantity > p.stock) q.setQty.run(p.stock, req.user.id, p.id);
      q.setSaved.run(req.body.savedForLater ? 1 : 0, req.user.id, p.id);
    }
    res.json(cart(req));
  });

r.delete('/cart/:productId', validate(z.object({ productId }), 'params'), (req, res) => {
  q.remove.run(req.user.id, req.params.productId);
  res.json(cart(req));
});

r.delete('/cart', (req, res) => {
  q.clear.run(req.user.id);
  res.json(cart(req));
});

// ---- Wishlist ----
r.get('/wishlist', (req, res) => res.json(q.wish.all(req.user.id).map(productView)));

r.post('/wishlist', validate(z.object({ productId })), (req, res) => {
  if (!q.product.get(req.body.productId)) throw new HttpError(404, 'Product not found');
  q.wishAdd.run(req.user.id, req.body.productId);
  res.status(201).json({ success: true });
});

r.delete('/wishlist/:productId', validate(z.object({ productId }), 'params'), (req, res) => {
  q.wishDel.run(req.user.id, req.params.productId);
  res.json({ success: true });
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

r.get('/addresses', (req, res) => res.json(q.addresses.all(req.user.id)));

r.post('/addresses', validate(addressSchema), (req, res) => {
  if (q.addressCount.get(req.user.id).n >= 10) throw new HttpError(400, 'You can save up to 10 addresses');
  const a = req.body;
  const first = q.addressCount.get(req.user.id).n === 0;
  const { lastInsertRowid } = q.addrInsert.run(req.user.id, a.name, a.phone, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode, a.type, first ? 1 : 0);
  res.status(201).json({ id: Number(lastInsertRowid), addresses: q.addresses.all(req.user.id) });
});

r.put('/addresses/:id', validate(idParam, 'params'), validate(addressSchema), (req, res) => {
  const a = req.body;
  const { changes } = q.addrUpdate.run(a.name, a.phone, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode, a.type, req.params.id, req.user.id);
  if (!changes) throw new HttpError(404, 'Address not found');
  res.json(q.addresses.all(req.user.id));
});

r.post('/addresses/:id/default', validate(idParam, 'params'), (req, res) => {
  q.addrClearDefault.run(req.user.id);
  if (!q.addrSetDefault.run(req.params.id, req.user.id).changes) throw new HttpError(404, 'Address not found');
  res.json(q.addresses.all(req.user.id));
});

r.delete('/addresses/:id', validate(idParam, 'params'), (req, res) => {
  if (!q.addrDelete.run(req.params.id, req.user.id).changes) throw new HttpError(404, 'Address not found');
  res.json(q.addresses.all(req.user.id));
});

// ---- Coupons ----
r.get('/coupons', (req, res) => {
  const now = new Date();
  res.json(q.coupons.all().map((c) => ({
    ...c,
    categories: c.categories ? JSON.parse(c.categories) : null,
    first_order_only: Boolean(c.first_order_only),
    expired: c.expires_at ? new Date(c.expires_at) < now : false,
  })));
});

export default r;
