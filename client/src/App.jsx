import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { authAPI, cartAPI, productsAPI, wishlistAPI } from './api.js';
import { useAuthStore, useCartStore, useWishlistStore } from './store.js';
import Header from './components/Header';
import Footer from './components/Footer';
import { Toasts } from './components/ui.jsx';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Wishlist from './pages/Wishlist';
import Checkout from './pages/Checkout';
import Orders, { OrderDetail } from './pages/Orders';
import Profile from './pages/Profile';
import PaymentConfirmation from './pages/PaymentConfirmation';

function ProtectedRoute({ children }) {
  const token = useAuthStore((s) => s.token);
  const location = useLocation();
  return token ? children : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function NotFound() {
  return <div className="mx-auto max-w-7xl px-4 py-20 text-center"><h1 className="text-2xl font-semibold">Page not found</h1></div>;
}

export default function App() {
  const token = useAuthStore((s) => s.token);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    productsAPI.categories().then(({ data }) => setCategories(data)).catch(() => {});
  }, []);

  // After login (or on reload with a saved token) load the profile, cart and wishlist.
  useEffect(() => {
    if (!token) return;
    authAPI.profile().then(({ data }) => useAuthStore.getState().setUser(data)).catch(() => {});
    cartAPI.get().then(({ data }) => useCartStore.getState().setCart(data)).catch(() => {});
    wishlistAPI.get().then(({ data }) => useWishlistStore.getState().setIds(data.map((p) => p.id))).catch(() => {});
  }, [token]);

  const guard = (el) => <ProtectedRoute>{el}</ProtectedRoute>;

  return (
    <Router>
      <ScrollToTop />
      <div className="flex min-h-screen flex-col">
        <Header categories={categories} />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home categories={categories} />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/products" element={<Products categories={categories} />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/cart" element={guard(<Cart />)} />
            <Route path="/wishlist" element={guard(<Wishlist />)} />
            <Route path="/checkout" element={guard(<Checkout />)} />
            <Route path="/orders" element={guard(<Orders />)} />
            <Route path="/orders/:orderId" element={guard(<OrderDetail />)} />
            <Route path="/account" element={guard(<Profile />)} />
            <Route path="/profile" element={<Navigate to="/account" replace />} />
            <Route path="/order-confirmation" element={guard(<PaymentConfirmation />)} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
        <Toasts />
      </div>
    </Router>
  );
}
