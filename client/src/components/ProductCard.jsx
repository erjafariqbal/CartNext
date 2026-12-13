import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useAuthStore, useWishlistStore } from '../store.js';
import useShop from '../useShop.js';

export default function ProductCard({ product }) {
  const { isInWishlist, addItem, removeItem } = useWishlistStore();
  const inWishlist = isInWishlist(product.id);
  const token = useAuthStore((state) => state.token);
  const navigate = useNavigate();
  const { goToCart, buyNow } = useShop();

  const handleWishlistToggle = (e) => {
    e.preventDefault();
    if (!token) {
      navigate('/login');
    } else if (inWishlist) {
      removeItem(product.id);
    } else {
      addItem(product);
    }
  };

  const discount = product.original_price
    ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
    : 0;

  return (
    <Link to={`/product/${product.id}`}>
      <div className="card overflow-hidden">
        <div className="relative overflow-hidden bg-gray-100 h-64">
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover hover:scale-110 transition-transform duration-300"
          />
          {discount > 0 && (
            <div className="absolute top-3 right-3 bg-red-600 text-white px-3 py-1 rounded-md text-sm font-bold">
              -{discount}%
            </div>
          )}
          <button
            onClick={handleWishlistToggle}
            className="absolute top-3 left-3 bg-white rounded-full p-2 hover:bg-gray-100"
          >
            <Heart
              size={20}
              fill={inWishlist ? 'currentColor' : 'none'}
              className={inWishlist ? 'text-red-600' : 'text-gray-600'}
            />
          </button>
        </div>
        <div className="p-4">
          <h3 className="font-bold text-gray-800 mb-2 line-clamp-2 h-14">
            {product.name}
          </h3>
          <div className="flex items-center gap-2 mb-3">
            <div className="flex items-center gap-1">
              <Star size={16} fill="currentColor" className="text-yellow-400" />
              <span className="text-sm font-medium">{product.rating}</span>
            </div>
            <span className="text-xs text-gray-500">({product.reviews})</span>
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-xl font-bold text-gray-900">₹{product.price}</span>
            {product.original_price && (
              <span className="text-sm text-gray-500 line-through">
                ₹{product.original_price}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={(e) => { e.preventDefault(); goToCart(product.id); }}
              className="flex-1 btn btn-outline flex items-center justify-center gap-2 px-2"
            >
              <ShoppingCart size={18} />
              Add to Cart
            </button>
            <button
              onClick={(e) => { e.preventDefault(); buyNow(product.id); }}
              className="flex-1 btn btn-primary px-2"
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
}
