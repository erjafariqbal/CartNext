# Quick Start Guide - MyEcommerce

## 🚀 Get Running in 5 Minutes

### Step 1: Start Backend (Terminal 1)

```bash
cd /Users/zafariqbal/MyEcommerce/server
npm install
npm run dev
```

**Expected output:**
```
✅ Database initialized successfully
🚀 Server running on http://localhost:5000
📊 API base: http://localhost:5000/api
```

### Step 2: Start Frontend (Terminal 2)

```bash
cd /Users/zafariqbal/MyEcommerce/client
npm install
npm run dev
```

**Expected output:**
```
  VITE v5.0.8  ready in 234 ms

  ➜  Local:   http://localhost:3000/
  ➜  press h to show help
```

### Step 3: Open in Browser

Visit: **http://localhost:3000**

---

## 📝 Test the App

### Step 1: Create Account
1. Click "Sign Up"
2. Fill in details:
   - Name: John Doe
   - Email: john@example.com
   - Password: test123

### Step 2: Browse Products
1. Click "All Products" or categories
2. Use filters: price, category, sort
3. Click on any product to view details

### Step 3: Shopping Cart
1. Click "Add to Cart" on any product
2. Go to Cart (top right)
3. Update quantities or remove items
4. Click "Proceed to Checkout"

### Step 4: Checkout & Order
1. Enter shipping details
2. Select payment method
3. Click "Place Order"
4. See order confirmation

### Step 5: View Orders
1. Click user menu (top right)
2. Select "My Orders"
3. Click on any order to see details

---

## ✨ Features to Try

- 🔍 **Search**: Type in search bar
- 🏷️ **Filter**: By price, category, rating
- ❤️ **Wishlist**: Heart icon on products
- 📦 **Cart**: Shopping cart with quantity updates
- 👤 **Profile**: View and edit your info
- 📊 **Orders**: Track all orders

---

## 📊 Sample Products

Already available in database:

| Product | Category | Price |
|---------|----------|-------|
| Wireless Bluetooth Headphones | Electronics | ₹4,999 |
| Smart Watch Pro | Electronics | ₹15,999 |
| Winter Jacket | Fashion | ₹2,499 |
| Stainless Steel Cookware Set | Home & Kitchen | ₹3,999 |
| Programming Books Bundle | Books | ₹1,999 |

---

## 🔧 Useful Commands

### Backend
```bash
npm run dev      # Start development server
npm start        # Start production server
```

### Frontend
```bash
npm run dev      # Start dev server
npm run build    # Build for production
npm run preview  # Preview production build
```

---

## 🛠️ Common Issues

### Connection Refused?
Make sure both backend and frontend are running in separate terminals

### "Cannot GET /api..."?
Check that backend is running on `http://localhost:5000`

### Pages not loading?
Clear browser cache or hard refresh (Ctrl+Shift+R or Cmd+Shift+R)

---

## 📱 Mobile Testing

Frontend is fully responsive. Test on:
- Desktop browser
- Mobile device (same WiFi, use IP instead)
- Chrome DevTools mobile view (F12 → mobile icon)

---

## 🚀 Next Steps

After testing locally:

1. **Deploy Backend** to Heroku, Railway, or AWS
2. **Deploy Frontend** to Cloudflare Pages or Vercel
3. **Add Stripe** for real payments
4. **Add more products** to database
5. **Customize** colors, logo, text

---

## 📚 Documentation

- Full docs: See [README.md](./README.md)
- API endpoints: See [Backend API Documentation](./README.md#-api-documentation)
- File structure: See [Project Structure](./README.md#-development)

---

**Ready?** Open http://localhost:3000 and start shopping! 🛍️
