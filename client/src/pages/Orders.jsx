import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronRight, Package } from 'lucide-react';
import { ordersAPI } from '../api.js';
import { toast } from '../store.js';
import { STATUS, date, errorText, img, inr } from '../format.js';
import { Empty, Img, Spinner } from '../components/ui.jsx';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('ALL');
  useEffect(() => { ordersAPI.list().then(({ data }) => setOrders(data)).catch(() => setOrders([])); }, []);
  if (!orders) return <Spinner />;

  const groups = { ALL: () => true, ACTIVE: (o) => ['CONFIRMED', 'SHIPPED', 'OUT_FOR_DELIVERY'].includes(o.status),
    DELIVERED: (o) => o.status === 'DELIVERED', CANCELLED: (o) => ['CANCELLED', 'PAYMENT_FAILED'].includes(o.status) };
  const shown = orders.filter(groups[filter]);

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">My Orders</h1>
        <div className="flex gap-2">
          {Object.keys(groups).map((g) => (
            <button key={g} onClick={() => setFilter(g)} className={`chip ${filter === g ? 'border-brand-600 bg-brand-50 text-brand-700' : ''}`}>{g[0] + g.slice(1).toLowerCase()}</button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <Empty icon={Package} title="No orders here" text="Orders you place will show up here." action={<Link to="/products" className="btn-primary">Start shopping</Link>} />}
      {shown.map((o) => (
        <Link key={o.id} to={`/orders/${o.id}`} className="panel flex items-center gap-4 p-4 transition hover:shadow-md">
          <div className="flex -space-x-4">
            {o.items.slice(0, 3).map((it) => <Img key={it.product_id} src={img(it.image, 100)} alt="" className="h-16 w-16 rounded border-2 border-white object-cover" />)}
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <p className="line-clamp-1 font-medium">{o.items[0]?.name}{o.items.length > 1 ? ` + ${o.items.length - 1} more` : ''}</p>
            <p className="mt-1 text-slate-500">{o.id} · {date(o.created_at)}</p>
          </div>
          <p className="hidden text-sm font-semibold sm:block">{inr(o.total)}</p>
          <p className={`w-36 text-sm font-semibold ${STATUS[o.status]?.tone}`}>● {STATUS[o.status]?.label || o.status}</p>
          <ChevronRight size={18} className="text-slate-400" />
        </Link>
      ))}
    </div>
  );
}

const TRACK = ['CONFIRMED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function OrderDetail() {
  const { orderId } = useParams();
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { ordersAPI.get(orderId).then(({ data }) => setO(data)).catch((err) => setError(errorText(err))); }, [orderId]);

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    try {
      const { data } = await ordersAPI.cancel(orderId);
      setO(data);
      toast('Order cancelled', 'success');
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  if (error) return <div className="py-20 text-center text-slate-600">{error}</div>;
  if (!o) return <Spinner />;
  const reached = TRACK.indexOf(o.status);
  const a = o.address;

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      <nav className="flex items-center gap-1 text-xs text-slate-500"><Link to="/orders" className="hover:text-brand-700">My Orders</Link><ChevronRight size={12} />{o.id}</nav>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="panel p-5 text-sm">
          <p className="mb-2 font-semibold">Delivery address</p>
          <p className="font-medium">{a.name}</p>
          <p className="text-slate-600">{a.line1}{a.landmark ? `, near ${a.landmark}` : ''}, {a.city}, {a.state} - {a.pincode}</p>
          <p className="mt-1">Phone: {a.phone}</p>
        </div>
        <div className="panel p-5 text-sm">
          <p className="mb-2 font-semibold">Payment</p>
          <p>{o.payment_method === 'COD' ? 'Cash on Delivery' : 'Online (Cashfree sandbox)'} · <span className="font-medium">{o.payment_status.replace('_', ' ')}</span></p>
          {o.cf_payment_id && <p className="text-slate-500">Cashfree payment ID: {o.cf_payment_id}</p>}
          <dl className="mt-3 space-y-1">
            <div className="flex justify-between"><dt>Items</dt><dd>{inr(o.items_mrp)}</dd></div>
            <div className="flex justify-between"><dt>Discount</dt><dd className="text-green-700">− {inr(o.items_mrp - o.items_price)}</dd></div>
            {o.coupon_discount > 0 && <div className="flex justify-between"><dt>Coupon {o.coupon_code}</dt><dd className="text-green-700">− {inr(o.coupon_discount)}</dd></div>}
            <div className="flex justify-between"><dt>Delivery</dt><dd>{o.delivery_fee ? inr(o.delivery_fee) : 'Free'}</dd></div>
            <div className="flex justify-between border-t pt-1 font-semibold"><dt>Total</dt><dd>{inr(o.total)}</dd></div>
          </dl>
        </div>
      </div>

      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={`font-semibold ${STATUS[o.status]?.tone}`}>{STATUS[o.status]?.label}</p>
          {o.can_cancel && <button onClick={cancel} className="btn-outline px-4 py-1.5 text-xs">CANCEL ORDER</button>}
        </div>
        {reached >= 0 && (
          <ol className="mt-5 grid grid-cols-4 text-center text-xs">
            {TRACK.map((s, i) => (
              <li key={s} className="relative">
                {i > 0 && <span className={`absolute right-1/2 top-3 h-1 w-full ${i <= reached ? 'bg-green-600' : 'bg-slate-200'}`} />}
                <span className={`relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full ${i <= reached ? 'bg-green-600 text-white' : 'bg-slate-200'}`}>{i <= reached && <Check size={14} />}</span>
                <p className="mt-2">{STATUS[s].label}</p>
              </li>
            ))}
          </ol>
        )}
        <ul className="mt-5 space-y-1 border-t pt-3 text-xs text-slate-500">
          {o.events.map((e, i) => <li key={i}>{date(e.created_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {e.note}</li>)}
        </ul>
      </div>

      <div className="panel">
        {o.items.map((it) => (
          <Link key={it.product_id} to={`/product/${it.product_id}`} className="flex items-center gap-4 border-b px-5 py-4 last:border-0 hover:bg-slate-50">
            <Img src={img(it.image, 120)} alt={it.name} className="h-16 w-16 rounded object-cover" />
            <div className="flex-1 text-sm"><p className="font-medium">{it.name}</p><p className="text-slate-500">Qty {it.quantity} · Seller: {it.brand} Retail</p></div>
            <p className="text-sm font-semibold">{inr(it.price * it.quantity)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
