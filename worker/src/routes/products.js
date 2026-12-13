import { Hono } from 'hono';
import { z } from 'zod';
import { HttpError, parse, jsonBody, productId } from '../http.js';
import { all, first, run } from '../db.js';
import { requireAuth } from '../auth.js';

const r = new Hono();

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

const allProducts = (db) => all(db, 'SELECT * FROM products');
const categories = (db) => all(db, `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count,
  (SELECT image FROM products p WHERE p.category_id = c.id ORDER BY popularity DESC LIMIT 1) AS image
  FROM categories c ORDER BY sort`);
const one = (db, id) => first(db, 'SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?', id);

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

r.get('/categories', async (c) => c.json(await categories(c.env.DB)));

// Filtering is done in JS over a small catalog. This keeps the SQL free of string-built queries.
r.get('/', async (c) => {
  const f = parse(listSchema, c.req.query());
  let list = (await allProducts(c.env.DB)).map(productView);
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
  return c.json({
    products: list.slice(start, start + f.limit),
    facets,
    pagination: { total, page: f.page, limit: f.limit, pages: Math.max(1, Math.ceil(total / f.limit)) },
  });
});

r.get('/suggest', async (c) => {
  const term = parse(z.object({ q: z.string().trim().min(1).max(80) }), c.req.query()).q.toLowerCase();
  const items = (await allProducts(c.env.DB))
    .filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(term))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 8)
    .map((p) => ({ id: p.id, name: p.name, image: p.image, category_id: p.category_id }));
  return c.json(items);
});

// Home "dashboard": deal rails built from live data.
r.get('/home', async (c) => {
  const [rows, cats] = await Promise.all([allProducts(c.env.DB), categories(c.env.DB)]);
  const list = rows.map(productView);
  const inStock = list.filter((p) => p.in_stock);
  return c.json({
    deals: [...inStock].sort((a, b) => b.discount - a.discount).slice(0, 10),
    topRated: [...inStock].sort((a, b) => b.rating - a.rating).slice(0, 10),
    hurry: list.filter((p) => p.low_stock).slice(0, 10),
    byCategory: cats.map((cat) => ({
      category: cat,
      products: list.filter((p) => p.category_id === cat.id).sort((a, b) => b.popularity - a.popularity).slice(0, 6),
    })),
  });
});

r.get('/:id', async (c) => {
  const { id } = parse(z.object({ id: productId }), c.req.param());
  const db = c.env.DB;
  const p = productView(await one(db, id));
  if (!p) throw new HttpError(404, 'Product not found');
  const [reviews, similar] = await Promise.all([
    all(db, 'SELECT id, author, rating, title, body, is_sample, created_at FROM reviews WHERE product_id = ? ORDER BY id DESC LIMIT 20', id),
    all(db, 'SELECT * FROM products WHERE category_id = ? AND id != ? ORDER BY popularity DESC LIMIT 6', p.category_id, id),
  ]);
  return c.json({
    ...p,
    reviews: reviews.map((x) => ({ ...x, is_sample: Boolean(x.is_sample) })),
    similar: similar.map(productView),
  });
});

// Simulated delivery estimate by pincode.
r.get('/:id/delivery', async (c) => {
  const { id } = parse(z.object({ id: productId }), c.req.param());
  const { pincode: pin } = parse(z.object({ pincode: z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode') }), c.req.query());
  if (!(await one(c.env.DB, id))) throw new HttpError(404, 'Product not found');
  if (pin.startsWith('9')) return c.json({ deliverable: false, message: 'Sorry, we do not deliver to this pincode yet' });
  const days = 2 + (Number(pin.slice(-2)) % 5);
  const date = new Date(Date.now() + days * 86400000);
  return c.json({ deliverable: true, days, date: date.toISOString(), cod: Number(pin[0]) <= 7, message: `Delivery in ${days} days` });
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(80),
  body: z.string().trim().min(5).max(1000),
});
r.post('/:id/reviews', requireAuth, async (c) => {
  const { id } = parse(z.object({ id: productId }), c.req.param());
  const body = parse(reviewSchema, await jsonBody(c));
  const db = c.env.DB;
  const user = c.get('user');
  if (!(await one(db, id))) throw new HttpError(404, 'Product not found');
  const bought = await first(db, `SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.user_id = ? AND i.product_id = ? AND o.status IN ('CONFIRMED','SHIPPED','OUT_FOR_DELIVERY','DELIVERED') LIMIT 1`, user.id, id);
  if (!bought) throw new HttpError(403, 'Only customers who bought this product can review it');
  try {
    await run(db, 'INSERT INTO reviews (product_id, user_id, author, rating, title, body) VALUES (?, ?, ?, ?, ?, ?)',
      id, user.id, user.name, body.rating, body.title, body.body);
  } catch {
    throw new HttpError(409, 'You have already reviewed this product');
  }
  return c.json({ success: true }, 201);
});

export default r;
