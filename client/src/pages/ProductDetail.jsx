import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, Heart, ShoppingCart } from 'lucide-react';
import { productsAPI } from '../api.js';
import useShop from '../useShop.js';
import { useAuthStore, useWishlistStore } from '../store.js';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const token = useAuthStore((state) => state.token);
  const { goToCart, buyNow } = useShop();
  const { isInWishlist, addItem: addToWishlist, removeItem: removeFromWishlist } = useWishlistStore();

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await productsAPI.getProduct(id);
        setProduct(res.data);
      } catch (error) {
        console.error('Failed to fetch product:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  const handleAddToCart = async () => {
    setAddingToCart(true);
    await goToCart(product.id, quantity);
    setAddingToCart(false);
  };

  const handleWishlistToggle = () => {
    if (!token) {
      navigate('/login');
    } else if (isInWishlist(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  if (!product) {
    return <div className="text-center py-12">Product not found</div>;
  }

  const inWishlist = isInWishlist(product.id);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        {/* Product Image */}
        <div className="card p-4">
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-96 object-cover rounded-lg"
          />
        </div>

        {/* Product Details */}
        <div>
          <h1 className="text-3xl font-bold mb-4">{product.name}</h1>

          <div className="flex items-center gap-4 mb-6">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={20}
                    fill={i < Math.round(product.rating) ? 'currentColor' : 'none'}
                    className="text-yellow-400"
                  />
                ))}
              </div>
              <span className="font-bold">{product.rating}</span>
            </div>
            <span className="text-gray-600">({product.reviews} reviews)</span>
          </div>

          <div className="mb-6">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold text-gray-900">
                ₹{product.price}
              </span>
              {product.original_price && (
                <span className="text-lg text-gray-500 line-through">
                  ₹{product.original_price}
                </span>
              )}
            </div>
            {product.original_price && (
              <span className="text-green-600 font-semibold">
                Save ₹{product.original_price - product.price} (
                {Math.round(((product.original_price - product.price) / product.original_price) * 100)}%)
              </span>
            )}
          </div>

          <div className="card p-4 mb-6">
            <p className="text-gray-700 mb-4">{product.description}</p>
            <div className="grid grid-cols-2 gap-4">
              {product.specifications &&
                Object.entries(product.specifications).map(([key, value]) => (
                  <div key={key}>
                    <span className="font-medium capitalize">{key.replace(/_/g, ' ')}:</span>
                    <p className="text-gray-600">{value}</p>
                  </div>
                ))}
            </div>
          </div>

          <div className="flex gap-4 mb-6">
            <span className="text-sm font-medium">Stock: {product.stock} Available</span>
            <span className="text-sm font-medium">Seller: {product.seller}</span>
          </div>

          <div className="card p-6">
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Quantity</label>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="btn btn-secondary px-3"
                >
                  -
                </button>
                <span className="text-xl font-bold w-8 text-center">{quantity}</span>
                <button
                  onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                  className="btn btn-secondary px-3"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleAddToCart}
                disabled={addingToCart || product.stock === 0}
                className="flex-1 btn btn-primary flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <ShoppingCart size={20} />
                {addingToCart ? 'Adding...' : 'Add to Cart'}
              </button>
              <button
                onClick={() => buyNow(product.id, quantity)}
                disabled={product.stock === 0}
                className="flex-1 btn bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-50"
              >
                Buy Now
              </button>
              <button
                onClick={handleWishlistToggle}
                className="btn btn-secondary px-6 flex items-center gap-2"
              >
                <Heart
                  size={20}
                  fill={inWishlist ? 'currentColor' : 'none'}
                  className={inWishlist ? 'text-red-600' : ''}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      {product.reviews && product.reviews.length > 0 && (
        <div className="card p-6">
          <h2 className="text-2xl font-bold mb-6">Customer Reviews</h2>
          <div className="space-y-4">
            {product.reviews.map((review) => (
              <div key={review.id} className="border-b pb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold">{review.user_name}</p>
                    <div className="flex gap-1 mt-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          size={16}
                          fill={i < review.rating ? 'currentColor' : 'none'}
                          className="text-yellow-400"
                        />
                      ))}
                    </div>
                  </div>
                </div>
                {review.comment && (
                  <p className="text-gray-700 mt-2">{review.comment}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
