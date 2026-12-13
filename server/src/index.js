import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

// Mock data
const mockProducts = [
  {
    id: 'prod-1',
    name: 'Wireless Bluetooth Headphones',
    description: 'Premium noise-cancelling headphones',
    category: 'Electronics',
    price: 4999,
    original_price: 7999,
    stock: 50,
    rating: 4.5,
    reviews: 342,
    image_url: '/images/headphones.svg',
    seller: 'TechStore'
  },
  {
    id: 'prod-2',
    name: 'Smart Watch Pro',
    description: 'AMOLED display, 7-day battery',
    category: 'Electronics',
    price: 15999,
    original_price: 24999,
    stock: 30,
    rating: 4.3,
    reviews: 215,
    image_url: '/images/smartwatch.svg',
    seller: 'ElectroHub'
  },
  {
    id: 'prod-3',
    name: 'Winter Jacket',
    description: 'Premium waterproof jacket',
    category: 'Fashion',
    price: 2499,
    original_price: 4999,
    stock: 45,
    rating: 4.6,
    reviews: 128,
    image_url: '/images/jacket.svg',
    seller: 'FashionHub'
  },
  {
    id: 'prod-4',
    name: 'Stainless Steel Cookware',
    description: '8-piece non-stick cookware set',
    category: 'Home & Kitchen',
    price: 3999,
    original_price: 7999,
    stock: 20,
    rating: 4.4,
    reviews: 187,
    image_url: '/images/cookware.svg',
    seller: 'HomeEssentials'
  },
  {
    id: 'prod-5',
    name: 'Programming Books Bundle',
    description: 'Complete bundle of 5 essential books',
    category: 'Books',
    price: 1999,
    original_price: 3499,
    stock: 100,
    rating: 4.7,
    reviews: 456,
    image_url: '/images/books.svg',
    seller: 'BookStore'
  }
];

const mockCategories = [
  { id: 'cat-1', name: 'Electronics', description: 'Phones, Laptops, Accessories' },
  { id: 'cat-2', name: 'Fashion', description: 'Clothing, Shoes, Accessories' },
  { id: 'cat-3', name: 'Home & Kitchen', description: 'Furniture, Appliances' },
  { id: 'cat-4', name: 'Books', description: 'E-Books, Physical Books' },
  { id: 'cat-5', name: 'Sports', description: 'Sports Equipment, Gear' },
];

// In-memory data per user. Cleared whenever the server restarts.
const users = new Map();

// Mock auth: any password works and the token only encodes name and email. Local testing only.
const makeToken = (user) => 'mock.' + Buffer.from(JSON.stringify(user)).toString('base64url');

function userData(email, name) {
  if (!users.has(email)) {
    users.set(email, {
      profile: { id: email, email, name, phone: '', address: '', city: '', state: '', pincode: '' },
      cart: [],
      wishlist: [],
      orders: []
    });
  }
  return users.get(email);
}

function auth(req, res, next) {
  const token = (req.headers.authorization || '').split(' ')[1] || '';
  try {
    const { email, name } = JSON.parse(Buffer.from(token.replace(/^mock\./, ''), 'base64url').toString());
    if (!email) throw new Error();
    req.data = userData(email, name);
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again' });
  }
}

const findProduct = (id) => mockProducts.find(p => p.id === id);

const cartView = (cart) => {
  const items = cart.map(({ productId, quantity }) => {
    const { name, price, image_url, stock } = findProduct(productId);
    return { id: productId, product_id: productId, name, price, image_url, stock, quantity };
  });
  return { items, total: items.reduce((sum, i) => sum + i.price * i.quantity, 0), itemCount: items.length };
};

// Auth endpoints
function signIn(req, res) {
  const { email, password, name } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const { profile } = userData(email, name || email.split('@')[0]);
  if (name) profile.name = name;
  res.json({ token: makeToken({ email, name: profile.name }), user: profile });
}
app.post('/api/auth/register', signIn);
app.post('/api/auth/login', signIn);

app.get('/api/auth/profile', auth, (req, res) => res.json(req.data.profile));

app.put('/api/auth/profile', auth, (req, res) => {
  for (const key of ['name', 'phone', 'address', 'city', 'state', 'pincode']) {
    if (typeof req.body[key] === 'string') req.data.profile[key] = req.body[key];
  }
  res.json(req.data.profile);
});

// Products endpoints
app.get('/api/products/categories', (req, res) => {
  res.json(mockCategories);
});

app.get('/api/products', (req, res) => {
  const { category, search, minPrice, maxPrice, sort, page = 1, limit = 20 } = req.query;

  let products = mockProducts;

  if (category) {
    products = products.filter(p => p.category === category);
  }

  if (search) {
    const term = search.toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(term) ||
      p.description.toLowerCase().includes(term)
    );
  }

  if (minPrice) {
    products = products.filter(p => p.price >= parseFloat(minPrice));
  }

  if (maxPrice) {
    products = products.filter(p => p.price <= parseFloat(maxPrice));
  }

  const sorters = {
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating
  };
  if (sorters[sort]) products = [...products].sort(sorters[sort]);

  res.json({
    products,
    pagination: {
      total: products.length,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(products.length / parseInt(limit))
    }
  });
});

app.get('/api/products/:id', (req, res) => {
  const product = mockProducts.find(p => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  res.json({ ...product, reviews: [] });
});

// Cart endpoints
app.get('/api/cart', auth, (req, res) => res.json(cartView(req.data.cart)));

app.post('/api/cart/add', auth, (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const product = findProduct(productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ error: 'Invalid quantity' });

  const line = req.data.cart.find(i => i.productId === productId);
  if (line) line.quantity = Math.min(product.stock, line.quantity + quantity);
  else req.data.cart.push({ productId, quantity: Math.min(product.stock, quantity) });
  res.json(cartView(req.data.cart));
});

app.put('/api/cart/:itemId', auth, (req, res) => {
  const { quantity } = req.body;
  const line = req.data.cart.find(i => i.productId === req.params.itemId);
  if (!line) return res.status(404).json({ error: 'Cart item not found' });
  if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ error: 'Invalid quantity' });
  line.quantity = Math.min(findProduct(line.productId).stock, quantity);
  res.json(cartView(req.data.cart));
});

app.delete('/api/cart/:itemId', auth, (req, res) => {
  req.data.cart = req.data.cart.filter(i => i.productId !== req.params.itemId);
  res.json(cartView(req.data.cart));
});

app.delete('/api/cart', auth, (req, res) => {
  req.data.cart = [];
  res.json(cartView(req.data.cart));
});

// Wishlist endpoints
app.get('/api/wishlist', auth, (req, res) => {
  const items = req.data.wishlist.map(findProduct);
  res.json({ items, count: items.length });
});

app.post('/api/wishlist/add', auth, (req, res) => {
  const { productId } = req.body;
  if (!findProduct(productId)) return res.status(404).json({ error: 'Product not found' });
  if (!req.data.wishlist.includes(productId)) req.data.wishlist.push(productId);
  res.json({ success: true });
});

app.delete('/api/wishlist/:productId', auth, (req, res) => {
  req.data.wishlist = req.data.wishlist.filter(id => id !== req.params.productId);
  res.json({ success: true });
});

// Orders endpoints
app.get('/api/orders', auth, (req, res) => res.json(req.data.orders));

app.get('/api/orders/:orderId', auth, (req, res) => {
  const order = req.data.orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

app.post('/api/orders/create', auth, (req, res) => {
  const { shippingAddress, paymentMethod } = req.body;
  const { items, total } = cartView(req.data.cart);
  if (!items.length) return res.status(400).json({ error: 'Cart is empty' });

  const order = {
    id: 'order-' + Date.now(),
    total_amount: total + Math.round(total * 0.1),
    status: 'pending',
    payment_method: paymentMethod,
    shipping_address: shippingAddress,
    created_at: new Date().toISOString(),
    items
  };
  req.data.orders.unshift(order);
  req.data.cart = [];
  res.json({ orderId: order.id, totalAmount: order.total_amount, status: order.status });
});

// Payment endpoints (simulated, no money moves)
app.post('/api/payment/create-intent', auth, (req, res) => {
  res.json({ clientSecret: 'pi_mock_' + Date.now() });
});

app.post('/api/payment/confirm', auth, (req, res) => {
  const order = req.data.orders.find(o => o.id === req.body.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  order.status = 'confirmed';
  res.json({ success: true });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API is running' });
});

app.listen(PORT, () => {
  console.log(`\n✅ Backend running on http://localhost:${PORT}`);
  console.log(`📊 API base: http://localhost:${PORT}/api`);
  console.log(`🧪 Mock data with ${mockProducts.length} sample products\n`);
});
