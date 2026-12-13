import { Router } from 'express';
import { z } from 'zod';
import { db } from '../database.js';
import { HttpError, productId, requireAuth, validate } from '../middleware.js';

const r = Router();

export function productView(p) {
  if (!p) return null;
  return {
    ...p,
    highlights: p.highlights ? JSON.parse(p.highlights) : [],
    specs: p.specs ? JSON.parse(p.specs) : {},
    assured: Boolean(p.assured),
    discount: Math.round(((p.mrp - p.price) / p.mrp) * 100),
    in_stock: p.stock > 0,
    low_stock: p.stock > 0 && p.stock <= 5,
  };
}

const allProducts = db.prepare('SELECT * FROM products');
const categories = db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count,
  (SELECT image FROM products p WHERE p.category_id = c.id ORDER BY popularity DESC LIMIT 1) AS image
  FROM categories c ORDER BY sort`);
const one = db.prepare('SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?');
const similar = db.prepare('SELECT * FROM products WHERE category_id = ? AND id != ? ORDER BY popularity DESC LIMIT 6');
const reviewsFor = db.prepare('SELECT id, author, rating, title, body, is_sample, created_at FROM reviews WHERE product_id = ? ORDER BY id DESC LIMIT 20');
const hasBought = db.prepare(`SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id
  WHERE o.user_id = ? AND i.product_id = ? AND o.status IN ('CONFIRMED','SHIPPED','OUT_FOR_DELIVERY','DELIVERED') LIMIT 1`);
const insertReview = db.prepare('INSERT INTO reviews (product_id, user_id, author, rating, title, body) VALUES (?, ?, ?, ?, ?, ?)');

const num = z.coerce.number().int().min(0).max(10_000_000);
const listSchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().regex(/^[a-z-]{2,40}$/).optional(),
  brands: z.string().max(400).optional(),
  minPrice: num.optional(),
  maxPrice: num.optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  minDiscount: z.coerce.number().int().min(0).max(90).optional(),
  inStock: z.enum(['1', 'true']).optional(),
  assured: z.enum(['1', 'true']).optional(),
  sort: z.enum(['relevance', 'popularity', 'price_asc', 'price_desc', 'newest', 'discount', 'rating']).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

r.get('/categories', (req, res) => res.json(categories.all()));

// Filtering is done in JS over a small catalog. This keeps the SQL free of string-built queries.
r.get('/', validate(listSchema, 'query'), (req, res) => {
  const f = req.validQuery;
  let list = allProducts.all().map(productView);
  if (f.category) list = list.filter((p) => p.category_id === f.category);
  if (f.q) {
    const terms = f.q.toLowerCase().split(/\s+/);
    list = list.filter((p) => {
      const hay = `${p.name} ${p.brand} ${p.category_id} ${p.description}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  // Facets are computed before price/brand filters so the sidebar shows every option in this category/search.
  const brandCounts = {};
  for (const p of list) brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1;
  const prices = list.map((p) => p.price);
  const facets = {
    brands: Object.entries(brandCounts).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
  };

  if (f.brands) {
    const set = new Set(f.brands.split(',').map((b) => b.trim()).filter(Boolean));
    list = list.filter((p) => set.has(p.brand));
  }
  if (f.minPrice !== undefined) list = list.filter((p) => p.price >= f.minPrice);
  if (f.maxPrice !== undefined) list = list.filter((p) => p.price <= f.maxPrice);
  if (f.minRating) list = list.filter((p) => p.rating >= f.minRating);
  if (f.minDiscount) list = list.filter((p) => p.discount >= f.minDiscount);
  if (f.inStock) list = list.filter((p) => p.in_stock);
  if (f.assured) list = list.filter((p) => p.assured);

  const sorters = {
    popularity: (a, b) => b.popularity - a.popularity,
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    newest: (a, b) => b.created_at.localeCompare(a.created_at),
    discount: (a, b) => b.discount - a.discount,
    rating: (a, b) => b.rating - a.rating,
  };
  if (sorters[f.sort]) list.sort(sorters[f.sort]);
  else list.sort((a, b) => Number(b.in_stock) - Number(a.in_stock) || b.popularity - a.popularity); // relevance

  const total = list.length;
  const start = (f.page - 1) * f.limit;
  res.json({
    products: list.slice(start, start + f.limit),
    facets,
    pagination: { total, page: f.page, limit: f.limit, pages: Math.max(1, Math.ceil(total / f.limit)) },
  });
});

r.get('/suggest', validate(z.object({ q: z.string().trim().min(1).max(80) }), 'query'), (req, res) => {
  const term = req.validQuery.q.toLowerCase();
  const items = allProducts.all()
    .filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(term))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 8)
    .map((p) => ({ id: p.id, name: p.name, image: p.image, category_id: p.category_id }));
  res.json(items);
});

// Home "dashboard": deal rails built from live data.
r.get('/home', (req, res) => {
  const all = allProducts.all().map(productView);
  const inStock = all.filter((p) => p.in_stock);
  res.json({
    deals: [...inStock].sort((a, b) => b.discount - a.discount).slice(0, 10),
    topRated: [...inStock].sort((a, b) => b.rating - a.rating).slice(0, 10),
    hurry: all.filter((p) => p.low_stock).slice(0, 10),
    byCategory: categories.all().map((c) => ({
      category: c,
      products: all.filter((p) => p.category_id === c.id).sort((a, b) => b.popularity - a.popularity).slice(0, 6),
    })),
  });
});

r.get('/:id', validate(z.object({ id: productId }), 'params'), (req, res) => {
  const p = productView(one.get(req.params.id));
  if (!p) throw new HttpError(404, 'Product not found');
  res.json({
    ...p,
    reviews: reviewsFor.all(p.id).map((x) => ({ ...x, is_sample: Boolean(x.is_sample) })),
    similar: similar.all(p.category_id, p.id).map(productView),
  });
});

// Simulated delivery estimate by pincode.
r.get('/:id/delivery', validate(z.object({ id: productId }), 'params'),
  validate(z.object({ pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode') }), 'query'),
  (req, res) => {
    const p = one.get(req.params.id);
    if (!p) throw new HttpError(404, 'Product not found');
    const pin = req.validQuery.pincode;
    if (pin.startsWith('9')) return res.json({ deliverable: false, message: 'Sorry, we do not deliver to this pincode yet' });
    const days = 2 + (Number(pin.slice(-2)) % 5);
    const date = new Date(Date.now() + days * 86400000);
    res.json({ deliverable: true, days, date: date.toISOString(), cod: Number(pin[0]) <= 7, message: `Delivery in ${days} days` });
  });

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(80),
  body: z.string().trim().min(5).max(1000),
});
r.post('/:id/reviews', requireAuth, validate(z.object({ id: productId }), 'params'), validate(reviewSchema), (req, res) => {
  if (!one.get(req.params.id)) throw new HttpError(404, 'Product not found');
  if (!hasBought.get(req.user.id, req.params.id)) throw new HttpError(403, 'Only customers who bought this product can review it');
  try {
    insertReview.run(req.params.id, req.user.id, req.user.name, req.body.rating, req.body.title, req.body.body);
  } catch {
    throw new HttpError(409, 'You have already reviewed this product');
  }
  res.status(201).json({ success: true });
});

export default r;
