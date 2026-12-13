import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle, AlertCircle } from 'lucide-react';
import { ordersAPI } from '../api.js';
import { useCartStore } from '../store.js';

export default function PaymentConfirmation() {
  const navigate = useNavigate();
  const location = useLocation();
  const clearCart = useCartStore((state) => state.clearCart);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const orderId = location.state?.orderId;

  useEffect(() => {
    if (!orderId) {
      navigate('/cart');
      return;
    }

    const fetchOrder = async () => {
      try {
        const res = await ordersAPI.getOrder(orderId);
        setOrder(res.data);
        clearCart();
      } catch (error) {
        console.error('Failed to fetch order:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [orderId, navigate, clearCart]);

  if (loading) {
    return <div className="text-center py-12">Processing your order...</div>;
  }

  if (!order) {
    return <div className="text-center py-12">Order not found</div>;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="card p-8 text-center">
        <div className="flex justify-center mb-6">
          <CheckCircle size={64} className="text-green-600" />
        </div>

        <h1 className="text-3xl font-bold mb-2">Order Confirmed!</h1>
        <p className="text-gray-600 mb-6">Thank you for your purchase</p>

        <div className="bg-gray-50 p-6 rounded-lg mb-8">
          <div className="mb-4">
            <label className="text-sm text-gray-600">Order ID</label>
            <p className="text-lg font-bold">{order.id}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-sm text-gray-600">Order Date</label>
              <p className="font-semibold">
                {new Date(order.created_at).toLocaleDateString()}
              </p>
            </div>
            <div>
              <label className="text-sm text-gray-600">Order Total</label>
              <p className="font-semibold">₹{order.total_amount}</p>
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-600">Status</label>
            <span className="inline-block mt-2 px-4 py-2 rounded-full bg-green-100 text-green-800 font-medium">
              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
            </span>
          </div>
        </div>

        {order.items && order.items.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold mb-4 text-left">Order Items</h2>
            <div className="space-y-2 text-left">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between py-2 border-b">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-sm text-gray-600">Quantity: {item.quantity}</p>
                  </div>
                  <p className="font-semibold">₹{item.price * item.quantity}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-blue-50 p-4 rounded-lg mb-8 text-left">
          <div className="flex gap-3">
            <AlertCircle size={20} className="text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-blue-900">What's Next?</p>
              <ul className="text-sm text-blue-800 mt-2 space-y-1">
                <li>✓ Order confirmation sent to your email</li>
                <li>✓ Your order will be shipped soon</li>
                <li>✓ Track your order in "My Orders"</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          <button
            onClick={() => navigate('/orders')}
            className="flex-1 btn btn-primary"
          >
            View My Orders
          </button>
          <button
            onClick={() => navigate('/products')}
            className="flex-1 btn btn-secondary"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
