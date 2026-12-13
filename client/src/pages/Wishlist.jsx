import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, ArrowLeft, ShoppingCart } from 'lucide-react';
import { wishlistAPI, cartAPI } from '../api.js';
import { useWishlistStore, useCartStore } from '../store.js';
import ProductCard from '../components/ProductCard';

export default function Wishlist() {
  const navigate = useNavigate();
  const { items, setItems, removeItem } = useWishlistStore();

  useEffect(() => {
    const fetchWishlist = async () => {
      try {
        const res = await wishlistAPI.getWishlist();
        setItems(res.data.items);
      } catch (error) {
        console.error('Failed to fetch wishlist:', error);
      }
    };

    fetchWishlist();
  }, [setItems]);

  const handleRemove = async (productId) => {
    try {
      await wishlistAPI.removeFromWishlist(productId);
      removeItem(productId);
    } catch (error) {
      alert('Failed to remove from wishlist');
    }
  };

  const handleAddToCart = async (product) => {
    try {
      await cartAPI.addToCart(product.id, 1);
      alert('Added to cart!');
    } catch (error) {
      alert('Failed to add to cart');
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center">
        <h1 className="text-3xl font-bold mb-4">Your Wishlist is Empty</h1>
        <p className="text-gray-600 mb-6">Add items you love to your wishlist</p>
        <button
          onClick={() => navigate('/products')}
          className="btn btn-primary"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 mb-6"
      >
        <ArrowLeft size={20} />
        Back
      </button>

      <h1 className="text-3xl font-bold mb-8">My Wishlist ({items.length})</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {items.map((product) => (
          <div key={product.id} className="card overflow-hidden relative">
            <ProductCard product={product} />
            <button
              onClick={() => handleRemove(product.id)}
              className="absolute top-3 right-3 bg-red-600 text-white p-2 rounded-full hover:bg-red-700"
            >
              <Trash2 size={18} />
            </button>
            <button
              onClick={() => handleAddToCart(product)}
              className="w-full px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center gap-2 mt-2"
            >
              <ShoppingCart size={18} />
              Add to Cart
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
