import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ShoppingCart } from 'lucide-react';
import { cartAPI } from '../api.js';
import { toast, useCartStore } from '../store.js';
import { errorText, img } from '../format.js';
import PriceDetails from '../components/PriceDetails';
import { Empty, Img, Price, Spinner, StockNote } from '../components/ui.jsx';

function Line({ l, onChange, busy }) {
  const out = l.stock === 0;
  const tooMany = !out && l.quantity > l.stock;
  const max = Math.min(5, Math.max(l.stock, 1));
  return (
    <div className="flex gap-4 border-b px-5 py-5 last:border-0">
      <Link to={`/product/${l.product_id}`} className="shrink-0">
        <Img src={img(l.image, 160)} alt={l.name} className={`h-24 w-24 rounded object-cover ${out ? 'grayscale' : ''}`} />
      </Link>
      <div className="min-w-0 flex-1 space-y-1.5">
        <Link to={`/product/${l.product_id}`} className="line-clamp-2 text-sm font-medium hover:text-brand-700">{l.name}</Link>
        <p className="text-xs text-slate-500">Seller: {l.brand} Retail</p>
        <Price price={l.price} mrp={l.mrp} />
        <StockNote stock={l.stock} />
        {tooMany && <p className="text-xs text-red-600">Only {l.stock} available. Reduce the quantity to continue.</p>}
        <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
          {!l.saved_for_later && (
            <div className="flex items-center rounded-full border">
              <button disabled={busy || l.quantity <= 1} onClick={() => onChange('qty', l.quantity - 1)} className="h-8 w-8 rounded-full text-lg disabled:opacity-30" aria-label="Decrease quantity">−</button>
              <span className="w-8 text-center font-semibold">{l.quantity}</span>
              <button disabled={busy || l.quantity >= max} onClick={() => onChange('qty', l.quantity + 1)} className="h-8 w-8 rounded-full text-lg disabled:opacity-30" aria-label="Increase quantity">+</button>
            </div>
          )}
          <button disabled={busy || (l.saved_for_later && out)} onClick={() => onChange('save', !l.saved_for_later)} className="font-semibold uppercase text-slate-700 hover:text-brand-700 disabled:opacity-40">
            {l.saved_for_later ? 'Move to cart' : 'Save for later'}
          </button>
          <button disabled={busy} onClick={() => onChange('remove')} className="font-semibold uppercase text-slate-700 hover:text-red-600">Remove</button>
        </div>
      </div>
    </div>
  );
}

export default function Cart() {
  const cart = useCartStore((s) => s.cart);
  const setCart = useCartStore((s) => s.setCart);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => { cartAPI.get().then(({ data }) => setCart(data)).catch(() => toast('Could not load your cart', 'error')); }, [setCart]);

  const change = async (l, action, value) => {
    setBusy(true);
    try {
      const { data } = action === 'remove' ? await cartAPI.remove(l.product_id)
        : action === 'qty' ? await cartAPI.update(l.product_id, { quantity: value })
        : await cartAPI.update(l.product_id, { savedForLater: value });
      setCart(data);
      if (action === 'remove') toast(`Removed ${l.name.split(' (')[0]}`);
      if (action === 'save') toast(value ? 'Saved for later' : 'Moved to cart');
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!cart) return <Spinner />;
  const blocked = cart.lines.some((l) => l.stock === 0 || l.quantity > l.stock);

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      {cart.lines.length === 0 ? (
        <Empty icon={ShoppingCart} title="Your cart is empty" text="Add items to it now." action={<Link to="/products" className="btn-primary">Shop now</Link>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="panel">
            <p className="border-b px-5 py-3 font-semibold">My Cart ({cart.itemCount})</p>
            {cart.lines.map((l) => <Line key={l.product_id} l={l} busy={busy} onChange={(a, v) => change(l, a, v)} />)}
            <div className="sticky bottom-0 flex justify-end border-t bg-white px-5 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
              <button disabled={blocked} onClick={() => navigate('/checkout')} className="btn-coral px-10 py-3.5">PLACE ORDER</button>
            </div>
          </div>
          <div className="space-y-3 lg:sticky lg:top-32 lg:self-start">
            <PriceDetails s={cart} />
            {blocked && <p className="text-sm text-red-600">Some items are out of stock or above available quantity. Remove them or save them for later to continue.</p>}
            <p className="flex items-center gap-2 text-xs text-slate-500"><ShieldCheck size={16} /> Safe and secure test payments. 100% simulated.</p>
          </div>
        </div>
      )}
      {cart.saved.length > 0 && (
        <div className="panel mt-4 lg:mr-[376px]">
          <p className="border-b px-5 py-3 font-semibold">Saved for later ({cart.saved.length})</p>
          {cart.saved.map((l) => <Line key={l.product_id} l={l} busy={busy} onChange={(a, v) => change(l, a, v)} />)}
        </div>
      )}
    </div>
  );
}
