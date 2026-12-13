import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, ArrowLeft } from 'lucide-react';
import { wishlistAPI } from '../api.js';
import { useWishlistStore } from '../store.js';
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
              onClick={() => removeItem(product.id)}
              className="absolute top-14 left-3 bg-red-600 text-white p-2 rounded-full hover:bg-red-700"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
