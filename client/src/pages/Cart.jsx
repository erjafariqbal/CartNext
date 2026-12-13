import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ArrowLeft } from 'lucide-react';
import { cartAPI } from '../api.js';
import { useCartStore } from '../store.js';

export default function Cart() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const { items, setItems } = useCartStore();

  useEffect(() => {
    const fetchCart = async () => {
      try {
        const res = await cartAPI.getCart();
        setItems(res.data.items, res.data.total);
      } catch (error) {
        console.error('Failed to fetch cart:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCart();
  }, [setItems]);

  const handleUpdateQuantity = async (itemId, quantity) => {
    if (quantity < 1) {
      handleRemove(itemId);
      return;
    }

    setUpdating(true);
    try {
      await cartAPI.updateCartItem(itemId, quantity);
      const updated = items.map((item) =>
        item.id === itemId ? { ...item, quantity } : item
      );
      const total = updated.reduce((sum, item) => sum + item.price * item.quantity, 0);
      setItems(updated, total);
    } catch (error) {
      alert('Failed to update quantity');
    } finally {
      setUpdating(false);
    }
  };

  const handleRemove = async (itemId) => {
    setUpdating(true);
    try {
      await cartAPI.removeFromCart(itemId);
      const updated = items.filter((item) => item.id !== itemId);
      const total = updated.reduce((sum, item) => sum + item.price * item.quantity, 0);
      setItems(updated, total);
    } catch (error) {
      alert('Failed to remove item');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading cart...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center">
        <h1 className="text-3xl font-bold mb-4">Your Cart is Empty</h1>
        <p className="text-gray-600 mb-6">Add some items to get started</p>
        <Link to="/products" className="btn btn-primary">
          Continue Shopping
        </Link>
      </div>
    );
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 mb-6"
      >
        <ArrowLeft size={20} />
        Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items */}
        <div className="lg:col-span-2">
          <h1 className="text-3xl font-bold mb-6">Shopping Cart</h1>

          <div className="space-y-4">
            {items.map((item) => (
              <div key={item.id} className="card p-6 flex gap-6">
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="w-24 h-24 object-cover rounded"
                />

                <div className="flex-1">
                  <Link to={`/product/${item.product_id}`} className="font-bold hover:text-blue-600">
                    {item.name}
                  </Link>
                  <p className="text-gray-600 mt-1">₹{item.price}</p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center border border-gray-300 rounded-lg">
                    <button
                      onClick={() =>
                        handleUpdateQuantity(item.id, item.quantity - 1)
                      }
                      disabled={updating}
                      className="px-3 py-2 hover:bg-gray-100 disabled:opacity-50"
                    >
                      -
                    </button>
                    <span className="px-4 py-2">{item.quantity}</span>
                    <button
                      onClick={() =>
                        handleUpdateQuantity(
                          item.id,
                          Math.min(item.stock, item.quantity + 1)
                        )
                      }
                      disabled={updating || item.quantity >= item.stock}
                      className="px-3 py-2 hover:bg-gray-100 disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>

                  <span className="font-bold w-20 text-right">
                    ₹{item.price * item.quantity}
                  </span>

                  <button
                    onClick={() => handleRemove(item.id)}
                    disabled={updating}
                    className="text-red-600 hover:text-red-800 disabled:opacity-50"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div>
          <div className="card p-6 sticky top-4">
            <h2 className="text-2xl font-bold mb-6">Order Summary</h2>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{total}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="text-green-600">Free</span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>₹{Math.round(total * 0.1)}</span>
              </div>
              <div className="border-t pt-3 flex justify-between font-bold text-lg">
                <span>Total</span>
                <span>₹{total + Math.round(total * 0.1)}</span>
              </div>
            </div>

            <button
              onClick={() => navigate('/checkout')}
              className="w-full btn btn-primary mb-3"
            >
              Proceed to Checkout
            </button>

            <Link to="/products" className="block text-center text-blue-600 hover:underline">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
