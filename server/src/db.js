import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Simple in-memory database for testing
const store = {
  users: [],
  products: [],
  categories: [],
  cartItems: [],
  wishlist: [],
  orders: [],
  orderItems: [],
  reviews: []
};

class MockDB {
  prepare(sql) {
    return {
      run: (...params) => ({ changes: 1 }),
      all: (...params) => this._query(sql, 'all', params),
      get: (...params) => this._query(sql, 'get', params),
    };
  }

  exec(sql) {
    // For CREATE TABLE - just ignore
    return null;
  }

  pragma(cmd) {
    return null;
  }

  _query(sql, type, params) {
    // Simplified query handling for testing
    return type === 'get' ? {} : [];
  }
}

export const db = new MockDB();

export function initDb() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      pincode TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Products table
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      original_price REAL,
      stock INTEGER DEFAULT 0,
      rating REAL DEFAULT 4.5,
      reviews INTEGER DEFAULT 0,
      image_url TEXT,
      specifications TEXT,
      seller TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Categories table
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      icon TEXT
    )
  `);

  // Cart table
  db.exec(`
    CREATE TABLE IF NOT EXISTS cart_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // Wishlist table
  db.exec(`
    CREATE TABLE IF NOT EXISTS wishlist (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id),
      UNIQUE(user_id, product_id)
    )
  `);

  // Orders table
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      total_amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      payment_method TEXT,
      shipping_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Order items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // Reviews table
  db.exec(`
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Seed initial data
  seedData();

  console.log('✅ Database initialized successfully');
}

function seedData() {
  const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories').get();

  if (categoryCount.count === 0) {
    const categories = [
      { id: 'cat-1', name: 'Electronics', description: 'Phones, Laptops, Accessories' },
      { id: 'cat-2', name: 'Fashion', description: 'Clothing, Shoes, Accessories' },
      { id: 'cat-3', name: 'Home & Kitchen', description: 'Furniture, Appliances' },
      { id: 'cat-4', name: 'Books', description: 'E-Books, Physical Books' },
      { id: 'cat-5', name: 'Sports', description: 'Sports Equipment, Gear' },
    ];

    const insertCategory = db.prepare(
      'INSERT INTO categories (id, name, description) VALUES (?, ?, ?)'
    );

    for (const cat of categories) {
      insertCategory.run(cat.id, cat.name, cat.description);
    }

    // Seed sample products
    const products = [
      {
        id: 'prod-1',
        name: 'Wireless Bluetooth Headphones',
        description: 'Premium noise-cancelling headphones with 30-hour battery',
        category: 'Electronics',
        price: 4999,
        original_price: 7999,
        stock: 50,
        rating: 4.5,
        reviews: 342,
        image_url: 'https://via.placeholder.com/300?text=Headphones',
        specifications: JSON.stringify({
          battery: '30 hours',
          noise_cancellation: 'Active',
          connector: 'Bluetooth 5.0'
        }),
        seller: 'TechStore'
      },
      {
        id: 'prod-2',
        name: 'Smart Watch Pro',
        description: 'AMOLED display, 7-day battery, health tracking',
        category: 'Electronics',
        price: 15999,
        original_price: 24999,
        stock: 30,
        rating: 4.3,
        reviews: 215,
        image_url: 'https://via.placeholder.com/300?text=SmartWatch',
        specifications: JSON.stringify({
          display: 'AMOLED 1.4"',
          battery: '7 days',
          water_resistant: '5ATM'
        }),
        seller: 'ElectroHub'
      },
      {
        id: 'prod-3',
        name: 'Winter Jacket',
        description: 'Premium waterproof winter jacket with thermal lining',
        category: 'Fashion',
        price: 2499,
        original_price: 4999,
        stock: 45,
        rating: 4.6,
        reviews: 128,
        image_url: 'https://via.placeholder.com/300?text=Jacket',
        specifications: JSON.stringify({
          material: 'Polyester + Thermal',
          size_range: 'XS-XXL',
          color: 'Black'
        }),
        seller: 'FashionHub'
      },
      {
        id: 'prod-4',
        name: 'Stainless Steel Cookware Set',
        description: '8-piece non-stick cookware set for all cooking needs',
        category: 'Home & Kitchen',
        price: 3999,
        original_price: 7999,
        stock: 20,
        rating: 4.4,
        reviews: 187,
        image_url: 'https://via.placeholder.com/300?text=Cookware',
        specifications: JSON.stringify({
          pieces: 8,
          material: 'Stainless Steel',
          non_stick: 'Yes'
        }),
        seller: 'HomeEssentials'
      },
      {
        id: 'prod-5',
        name: 'Programming Books Bundle',
        description: 'Complete bundle of 5 essential programming books',
        category: 'Books',
        price: 1999,
        original_price: 3499,
        stock: 100,
        rating: 4.7,
        reviews: 456,
        image_url: 'https://via.placeholder.com/300?text=Books',
        specifications: JSON.stringify({
          books: 5,
          format: 'Paperback',
          languages: 'English'
        }),
        seller: 'BookStore'
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products
      (id, name, description, category, price, original_price, stock, rating, reviews, image_url, specifications, seller)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const prod of products) {
      insertProduct.run(
        prod.id, prod.name, prod.description, prod.category,
        prod.price, prod.original_price, prod.stock, prod.rating,
        prod.reviews, prod.image_url, prod.specifications, prod.seller
      );
    }

    console.log('✅ Database seeded with sample data');
  }
}

export default db;
