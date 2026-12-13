// SQLite database using Node's built-in node:sqlite (no native build step needed).
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { categories, products, coupons, sampleReviews } from './seed/catalog.js';

fs.mkdirSync(path.dirname(config.dbFile), { recursive: true });
export const db = new DatabaseSync(config.dbFile);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT, sort INTEGER
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL, brand TEXT NOT NULL, description TEXT,
  highlights TEXT, specs TEXT,
  price INTEGER NOT NULL CHECK (price > 0),
  mrp INTEGER NOT NULL CHECK (mrp >= price),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  rating REAL, rating_count INTEGER, image TEXT,
  assured INTEGER DEFAULT 0, popularity INTEGER DEFAULT 0,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL REFERENCES products(id),
  user_id INTEGER REFERENCES users(id),
  author TEXT NOT NULL, rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT, body TEXT, is_sample INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, user_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  saved_for_later INTEGER NOT NULL DEFAULT 0,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS wishlist (
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL, phone TEXT NOT NULL,
  line1 TEXT NOT NULL, line2 TEXT, landmark TEXT,
  city TEXT NOT NULL, state TEXT NOT NULL, pincode TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'HOME', is_default INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY, description TEXT, type TEXT NOT NULL CHECK (type IN ('percent','flat')),
  value INTEGER NOT NULL, max_discount INTEGER, min_order INTEGER NOT NULL DEFAULT 0,
  categories TEXT, first_order_only INTEGER DEFAULT 0, expires_at TEXT, active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  items_mrp INTEGER NOT NULL, items_price INTEGER NOT NULL,
  coupon_code TEXT, coupon_discount INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  address TEXT NOT NULL,
  cf_order_id TEXT, payment_session_id TEXT, cf_payment_id TEXT,
  stock_released INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  order_id TEXT NOT NULL REFERENCES orders(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  name TEXT NOT NULL, image TEXT, brand TEXT,
  price INTEGER NOT NULL, mrp INTEGER NOT NULL, quantity INTEGER NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL, note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY, type TEXT, received_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at);
`);

// Run a function inside a transaction. node:sqlite has no helper for this.
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seed() {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0) {
    // Keep catalog text and photos in step with seed/catalog.js without touching live stock.
    const upd = db.prepare('UPDATE products SET name = ?, image = ?, description = ?, highlights = ?, specs = ? WHERE id = ?');
    for (const x of products) upd.run(x.name, x.image, x.description, JSON.stringify(x.highlights), JSON.stringify(x.specs), x.id);
    return;
  }
  tx(() => {
    const c = db.prepare('INSERT INTO categories (id, name, icon, sort) VALUES (?, ?, ?, ?)');
    for (const x of categories) c.run(x.id, x.name, x.icon, x.sort);

    const p = db.prepare(`INSERT INTO products (id, category_id, name, brand, description, highlights, specs, price, mrp, stock,
      rating, rating_count, image, assured, popularity, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const x of products) {
      p.run(x.id, x.category_id, x.name, x.brand, x.description, JSON.stringify(x.highlights), JSON.stringify(x.specs),
        x.price, x.mrp, x.stock, x.rating, x.rating_count, x.image, x.assured, x.popularity, x.created_at);
    }

    const k = db.prepare(`INSERT INTO coupons (code, description, type, value, max_discount, min_order, categories, first_order_only, expires_at)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    for (const x of coupons) {
      k.run(x.code, x.description, x.type, x.value, x.max_discount, x.min_order,
        x.categories ? JSON.stringify(x.categories) : null, x.first_order_only, x.expires_at);
    }

    const r = db.prepare('INSERT INTO reviews (product_id, author, rating, title, body, is_sample) VALUES (?, ?, ?, ?, ?, 1)');
    for (const [pid, rating, title, body] of sampleReviews) r.run(pid, 'Sample review', rating, title, body);
  });
  console.log(`🌱 Seeded ${products.length} products, ${categories.length} categories, ${coupons.length} coupons`);
}
seed();

// Demo login for local testing only (documented in SETUP.md). Never created in production.
if (!config.isProd && !db.prepare('SELECT 1 FROM users WHERE email = ?').get('demo@cartnest.test')) {
  db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)')
    .run('Demo Shopper', 'demo@cartnest.test', '9876543210', bcrypt.hashSync('Demo@1234', 12));
}
