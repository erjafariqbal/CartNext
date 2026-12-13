# MyEcommerce - Full-Stack E-Commerce Platform

A production-grade e-commerce platform built with **React + Node.js + SQLite**. Lightweight, fast, and feature-complete.

## 🚀 Features

✅ **User Authentication** - Register, login, and profile management  
✅ **Product Catalog** - Browse products with advanced filtering  
✅ **Search & Filter** - By category, price, rating, and more  
✅ **Shopping Cart** - Add/remove items, update quantities  
✅ **Wishlist** - Save favorite products  
✅ **Checkout** - Complete order management  
✅ **Payment Integration** - Stripe-ready (testable without keys)  
✅ **Order Tracking** - View order status and history  
✅ **Responsive Design** - Works on desktop, tablet, mobile  
✅ **Dashboard** - User dashboard for orders and profile  

## 📋 Tech Stack

### Backend
- **Node.js** + Express.js
- **SQLite** with better-sqlite3 (zero-config database)
- **JWT** for authentication
- **Bcrypt** for password hashing
- **Stripe** for payments (optional)

### Frontend
- **React 18** with Hooks
- **React Router** v6
- **Zustand** for state management
- **Tailwind CSS** for styling
- **Vite** for fast builds
- **Axios** for API calls

## 📦 Installation

### Prerequisites
- Node.js 16+ and npm
- Git

### Setup Backend

```bash
cd /Users/zafariqbal/MyEcommerce/server

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Start development server
npm run dev
```

The API will run on `http://localhost:5000`

### Setup Frontend

```bash
cd /Users/zafariqbal/MyEcommerce/client

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will run on `http://localhost:3000`

## 🔑 Environment Variables

### Backend (.env)
```env
PORT=5000
JWT_SECRET=your-secret-key-change-this
STRIPE_SECRET_KEY=sk_test_your_key_here (optional)
STRIPE_PUBLIC_KEY=pk_test_your_key_here (optional)
NODE_ENV=development
```

## 📚 API Documentation

### Authentication
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Login
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update profile

### Products
- `GET /api/products` - Get products with filtering
- `GET /api/products/:id` - Get single product
- `GET /api/products/categories` - Get all categories
- `POST /api/products/:id/review` - Add review

### Cart
- `GET /api/cart` - Get cart items
- `POST /api/cart/add` - Add to cart
- `PUT /api/cart/:itemId` - Update quantity
- `DELETE /api/cart/:itemId` - Remove from cart
- `DELETE /api/cart` - Clear cart

### Wishlist
- `GET /api/wishlist` - Get wishlist
- `POST /api/wishlist/add` - Add to wishlist
- `DELETE /api/wishlist/:productId` - Remove from wishlist
- `GET /api/wishlist/check/:productId` - Check if in wishlist

### Orders
- `GET /api/orders` - Get user orders
- `GET /api/orders/:orderId` - Get order details
- `POST /api/orders/create` - Create order
- `PUT /api/orders/:orderId/status` - Update order status

### Payment
- `POST /api/payment/create-intent` - Create payment intent
- `POST /api/payment/confirm` - Confirm payment
- `GET /api/payment/:orderId` - Get payment status

## 🧪 Testing

### Test Credentials
```
Email: test@example.com
Password: test123
```

### Sample Products
Database comes pre-seeded with 5 sample products across categories:
- Electronics (Headphones, Smart Watch)
- Fashion (Winter Jacket)
- Home & Kitchen (Cookware)
- Books (Programming Bundle)

## 📱 Pages & Routes

### Public Routes
- `/` - Home page
- `/products` - Product listing with filters
- `/product/:id` - Product detail page
- `/login` - Login page
- `/register` - Registration page

### Protected Routes (require login)
- `/cart` - Shopping cart
- `/wishlist` - Wishlist
- `/checkout` - Checkout page
- `/orders` - Order history
- `/orders/:orderId` - Order details
- `/profile` - User profile
- `/payment-confirmation` - Payment success page

## 🚀 Deployment

### Cloudflare Pages (Frontend)

1. Build the frontend:
```bash
cd client
npm run build
```

2. Push to GitHub and connect to Cloudflare Pages
3. Set build command: `npm run build`
4. Set publish directory: `dist`

### Deployment Environment Variables

Add to Cloudflare/hosting environment:
```
VITE_API_URL=https://your-api-domain.com/api
```

### Backend Deployment

Deploy to any Node.js hosting (Heroku, Railway, Render, AWS):

```bash
# Build
npm install

# Start
npm start
```

## 🔒 Security Features

✅ JWT authentication with token expiry  
✅ Password hashing with bcrypt  
✅ CORS enabled for frontend  
✅ SQL injection prevention with parameterized queries  
✅ XSS prevention with React sanitization  

## 📊 Database Schema

**Users** - User accounts and profiles  
**Products** - Product catalog  
**Categories** - Product categories  
**Cart Items** - Shopping cart  
**Wishlist** - Saved items  
**Orders** - Order history  
**Order Items** - Items in each order  
**Reviews** - Product reviews  

## 🛠️ Development

### File Structure

```
MyEcommerce/
├── server/
│   ├── src/
│   │   ├── index.js (main server)
│   │   ├── db.js (database setup)
│   │   ├── utils.js (auth utilities)
│   │   └── routes/
│   │       ├── auth.js
│   │       ├── products.js
│   │       ├── cart.js
│   │       ├── wishlist.js
│   │       ├── orders.js
│   │       └── payment.js
│   ├── package.json
│   ├── .env.example
│   └── ecommerce.db (auto-created)
│
├── client/
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── store.js (Zustand state)
│   │   ├── api.js (API client)
│   │   ├── components/
│   │   │   ├── Header.jsx
│   │   │   ├── Footer.jsx
│   │   │   └── ProductCard.jsx
│   │   └── pages/
│   │       ├── Home.jsx
│   │       ├── Login.jsx
│   │       ├── Register.jsx
│   │       ├── Products.jsx
│   │       ├── ProductDetail.jsx
│   │       ├── Cart.jsx
│   │       ├── Wishlist.jsx
│   │       ├── Checkout.jsx
│   │       ├── Orders.jsx
│   │       ├── Profile.jsx
│   │       └── PaymentConfirmation.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── postcss.config.js
│
├── .gitignore
└── README.md
```

## 🤝 Contributing

This is a demo e-commerce platform. Contributions are welcome!

## 📄 License

MIT License - feel free to use this project for learning or commercial purposes.

## ⚡ Performance Tips

- Frontend bundled with Vite (< 500KB gzipped)
- Backend uses SQLite for zero-configuration deployment
- Caching implemented for product categories
- Lazy loading for images
- Pagination for product lists

## 🐛 Troubleshooting

**Port 5000 already in use?**
```bash
lsof -i :5000  # Find process
kill -9 <PID>  # Kill process
```

**Port 3000 already in use?**
```bash
lsof -i :3000
kill -9 <PID>
```

**Database locked?**
Delete `ecommerce.db` and restart the server to reinitialize.

**API calls returning 401?**
Check that token is properly saved in localStorage and hasn't expired.

## 📞 Support

For issues or questions:
1. Check the README and troubleshooting section
2. Review the API documentation
3. Check browser console for errors
4. Check server logs (terminal where `npm run dev` is running)

---

Built with ❤️ for e-commerce enthusiasts
