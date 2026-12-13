import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { cartAPI, ordersAPI, paymentAPI } from '../api.js';
import { toast, useCartStore } from '../store.js';
import { date, errorText, img, inr } from '../format.js';
import { Img, Spinner } from '../components/ui.jsx';

// Order confirmation. For online payments the server checks the result with Cashfree before showing success.
export default function PaymentConfirmation() {
  const [params] = useSearchParams();
  const orderId = params.get('order_id') || '';
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const refresh = async () => {
    try {
      const { data } = await ordersAPI.get(orderId);
      const o = data.payment_method === 'CASHFREE' && data.status === 'PENDING_PAYMENT' ? (await paymentAPI.verify(orderId)).data : data;
      setOrder(o);
      cartAPI.get().then(({ data }) => useCartStore.getState().setCart(data)).catch(() => {});
    } catch (err) {
      setError(errorText(err, 'Could not load this order'));
    }
  };

  useEffect(() => {
    if (!/^ORD[A-Z0-9]{10,20}$/.test(orderId)) { setError('Invalid order link'); return; }
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const cancel = async () => {
    try {
      await ordersAPI.cancel(orderId);
      toast('Order cancelled. Items are still in your cart.');
      navigate('/cart');
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  if (error) return <div className="mx-auto max-w-xl px-4 py-20 text-center text-slate-600">{error}</div>;
  if (!order) return <Spinner label="Confirming your payment…" />;

  const ok = order.status === 'CONFIRMED';
  const pending = order.status === 'PENDING_PAYMENT';
  const eta = new Date(new Date(order.created_at.replace(' ', 'T') + 'Z').getTime() + 4 * 86400000).toISOString();

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <div className="panel flex flex-col items-center gap-2 px-6 py-10 text-center">
        {ok && <CheckCircle2 size={64} className="text-green-600" />}
        {pending && <Clock size={64} className="text-amber-500" />}
        {!ok && !pending && <XCircle size={64} className="text-red-500" />}
        <h1 className="text-2xl font-semibold">
          {ok ? 'Order placed successfully!' : pending ? 'Payment not completed yet' : order.status === 'CANCELLED' ? 'Order cancelled' : 'Payment failed'}
        </h1>
        <p className="text-sm text-slate-500">Order ID <b className="text-slate-800">{order.id}</b></p>
        {ok && <p className="text-sm text-slate-600">{order.payment_method === 'COD' ? `Pay ${inr(order.total)} on delivery.` : `Paid ${inr(order.total)} via Cashfree (sandbox).`} Expected delivery by <b>{date(eta, { weekday: 'short', day: 'numeric', month: 'short' })}</b>.</p>}
        {pending && <p className="max-w-md text-sm text-slate-600">We have not received confirmation from Cashfree. If you completed the payment, check again in a moment. Otherwise, cancel and try again; items are still in your cart.</p>}
        {order.status === 'PAYMENT_FAILED' && <p className="max-w-md text-sm text-slate-600">{order.events.at(-1)?.note}. No money was taken. Your items are still in your cart.</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {pending && <button onClick={refresh} className="btn-primary">Check again</button>}
          {pending && <button onClick={cancel} className="btn-outline">Cancel & return to cart</button>}
          {order.status === 'PAYMENT_FAILED' && <Link to="/checkout" className="btn-coral">Retry payment</Link>}
          {ok && <Link to={`/orders/${order.id}`} className="btn-primary">View order details</Link>}
          <Link to="/products" className="btn-outline">Continue shopping</Link>
        </div>
      </div>

      <div className="panel">
        <p className="border-b px-5 py-3 font-semibold">Items in this order</p>
        {order.items.map((it) => (
          <div key={it.product_id} className="flex items-center gap-4 border-b px-5 py-3 last:border-0">
            <Img src={img(it.image, 100)} alt={it.name} className="h-14 w-14 rounded object-cover" />
            <p className="flex-1 text-sm">{it.name} <span className="text-slate-500">× {it.quantity}</span></p>
            <p className="text-sm font-semibold">{inr(it.price * it.quantity)}</p>
          </div>
        ))}
        <div className="flex justify-between border-t px-5 py-3 font-semibold"><span>Total</span><span>{inr(order.total)}</span></div>
      </div>
      <p className="text-center text-xs text-slate-400">This is a test store. No email or SMS confirmation is sent.</p>
    </div>
  );
}
