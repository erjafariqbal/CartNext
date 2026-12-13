import { Link, useNavigate } from 'react-router-dom';
import { Search, ShoppingCart, Heart, User, LogOut } from 'lucide-react';
import { useAuthStore, useCartStore } from '../store.js';
import { useState } from 'react';

export default function Header() {
  const [searchQuery, setSearchQuery] = useState('');
  const { token, user, logout } = useAuthStore();
  const navigate = useNavigate();
  const cartItems = useCartStore((state) => state.items);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${searchQuery}`);
    }
  };

  return (
    <header className="bg-white shadow-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 py-4">
        {/* Top Bar */}
        <div className="flex justify-between items-center mb-4">
          <Link to="/" className="text-2xl font-bold text-blue-600">
            MyEcommerce
          </Link>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="flex-1 mx-8">
            <div className="relative">
              <input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-10"
              />
              <button type="submit" className="absolute right-3 top-2.5 text-gray-400">
                <Search size={20} />
              </button>
            </div>
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-4">
            {token && user ? (
              <>
                <Link to="/wishlist" className="relative">
                  <Heart size={24} className="text-gray-600 hover:text-red-600" />
                </Link>
                <Link to="/cart" className="relative">
                  <ShoppingCart size={24} className="text-gray-600 hover:text-blue-600" />
                  {cartItems.length > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {cartItems.length}
                    </span>
                  )}
                </Link>
                <div className="group relative">
                  <button className="flex items-center gap-2">
                    <User size={24} className="text-gray-600" />
                  </button>
                  <div className="hidden group-hover:block absolute right-0 bg-white shadow-md rounded-md py-2 w-48">
                    <Link to="/profile" className="block px-4 py-2 hover:bg-gray-100">
                      My Profile
                    </Link>
                    <Link to="/orders" className="block px-4 py-2 hover:bg-gray-100">
                      My Orders
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="block w-full text-left px-4 py-2 hover:bg-gray-100"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary">
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="border-t pt-3 flex gap-6">
          <Link to="/products" className="text-gray-600 hover:text-blue-600 font-medium">
            All Products
          </Link>
          <Link to="/products?category=Electronics" className="text-gray-600 hover:text-blue-600 font-medium">
            Electronics
          </Link>
          <Link to="/products?category=Fashion" className="text-gray-600 hover:text-blue-600 font-medium">
            Fashion
          </Link>
          <Link to="/products?category=Home & Kitchen" className="text-gray-600 hover:text-blue-600 font-medium">
            Home & Kitchen
          </Link>
        </nav>
      </div>
    </header>
  );
}
