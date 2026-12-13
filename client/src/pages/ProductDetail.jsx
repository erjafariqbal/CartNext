import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, Heart, MapPin, RotateCcw, ShieldCheck, ShoppingCart, Tag, Truck, Zap } from 'lucide-react';
import { couponAPI, productsAPI } from '../api.js';
import { useAuthStore, useWishlistStore } from '../store.js';
import useShop from '../useShop.js';
import { ProductRail } from '../components/ProductCard';
import { Assured, Img, Price, Rating, Spinner, StockNote } from '../components/ui.jsx';
import { date, errorText, img } from '../format.js';

const ZOOMS = [null, 1.6, 2.4];

function Delivery({ productId }) {
  const [pin, setPin] = useState('');
  const [result, setResult] = useState(null);
  const check = async (e) => {
    e.preventDefault();
    try {
      const { data } = await productsAPI.delivery(productId, pin);
      setResult(data);
    } catch (err) {
      setResult({ error: errorText(err) });
    }
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-8">
      <p className="w-24 shrink-0 text-sm text-slate-500">Delivery</p>
      <div className="flex-1">
        <form onSubmit={check} className="flex max-w-xs items-center gap-2 border-b-2 border-brand-600 pb-1">
          <MapPin size={16} className="text-brand-600" />
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter delivery pincode"
            inputMode="numeric" aria-label="Pincode" className="flex-1 text-sm outline-none" />
          <button className="text-sm font-semibold text-brand-700">Check</button>
        </form>
        {result?.error && <p className="mt-1 text-xs text-red-600">{result.error}</p>}
        {result && !result.error && (
          <p className={`mt-2 text-sm ${result.deliverable ? 'text-slate-800' : 'text-red-600'}`}>
            {result.deliverable
              ? <>Delivery by <b>{date(result.date, { weekday: 'short', day: 'numeric', month: 'short' })}</b> · {result.cod ? 'Cash on Delivery available' : 'Prepaid only'}</>
              : result.message}
          </p>
        )}
        <p className="mt-1 text-[11px] text-slate-400">Estimate only (simulated for this test store). Pincodes starting with 9 show “not deliverable”.</p>
      </div>
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [coupons, setCoupons] = useState([]);
  const token = useAuthStore((s) => s.token);
  const inWishlist = useWishlistStore((s) => s.ids.includes(id));
  const { goToCart, buyNow, toggleWishlist } = useShop();

  useEffect(() => {
    setP(null); setError(''); setActive(0); setQty(1);
    productsAPI.get(id).then(({ data }) => setP(data)).catch((err) => setError(errorText(err, 'Could not load this product')));
  }, [id]);
  useEffect(() => { if (token) couponAPI.list().then(({ data }) => setCoupons(data.filter((c) => !c.expired))).catch(() => {}); }, [token]);

  if (error) return <div className="mx-auto max-w-7xl px-4 py-20 text-center text-slate-600">{error}</div>;
  if (!p) return <Spinner />;

  const out = p.stock === 0;
  const maxQty = Math.min(5, p.stock);
  const offers = coupons.filter((c) => !c.categories || c.categories.includes(p.category_id)).slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-4">
      <nav className="flex items-center gap-1 text-xs text-slate-500">
        <Link to="/" className="hover:text-brand-700">Home</Link><ChevronRight size={12} />
        <Link to={`/products?category=${p.category_id}`} className="hover:text-brand-700">{p.category_name}</Link><ChevronRight size={12} />
        <span className="line-clamp-1 text-slate-700">{p.name}</span>
      </nav>

      <div className="panel grid gap-8 p-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:p-6">
        {/* Gallery + buy buttons */}
        <div className="md:sticky md:top-32 md:self-start">
          <div className="flex gap-3">
            <div className="flex flex-col gap-2">
              {ZOOMS.map((z, i) => (
                <button key={i} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)}
                  className={`h-16 w-16 overflow-hidden rounded border-2 ${active === i ? 'border-brand-600' : 'border-slate-200'}`}>
                  <Img src={img(p.image, 120, z)} alt={`${p.name} view ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            <div className="relative flex-1 overflow-hidden rounded-lg border bg-slate-50">
              <Img src={img(p.image, 700, ZOOMS[active])} alt={p.name} className={`aspect-square w-full object-cover ${out ? 'opacity-60 grayscale' : ''}`} />
              <button onClick={() => toggleWishlist(p.id)} aria-label="Toggle wishlist" className="absolute right-3 top-3 rounded-full bg-white p-2 shadow">
                <Heart size={20} className={inWishlist ? 'fill-coral-500 text-coral-500' : 'text-slate-400'} />
              </button>
            </div>
          </div>
          {!out && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <label htmlFor="qty" className="text-slate-500">Quantity</label>
              <select id="qty" value={qty} onChange={(e) => setQty(Number(e.target.value))} className="rounded border border-slate-300 px-2 py-1">
                {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
              </select>
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button disabled={out} onClick={() => goToCart(p.id, qty)} className="btn bg-amber-400 py-3.5 text-slate-900 hover:bg-amber-500">
              <ShoppingCart size={18} /> ADD TO CART
            </button>
            <button disabled={out} onClick={() => buyNow(p.id, qty)} className="btn-coral py-3.5">
              <Zap size={18} /> BUY NOW
            </button>
          </div>
          {out && <p className="mt-2 text-center text-sm text-slate-500">This item is currently unavailable. Add it to your wishlist to buy it later.</p>}
        </div>

        {/* Details */}
        <div className="space-y-5">
          <div>
            <p className="text-sm font-medium text-slate-500">{p.brand}</p>
            <h1 className="mt-1 text-xl font-medium text-slate-900">{p.name}</h1>
            <div className="mt-2 flex items-center gap-3">
              <Rating value={p.rating} />
              <span className="text-sm text-slate-500">{p.rating_count.toLocaleString('en-IN')} ratings</span>
              {p.assured && <Assured />}
            </div>
          </div>
          <div>
            {p.discount >= 30 && <p className="mb-1 text-sm font-semibold text-green-700">Special price</p>}
            <Price price={p.price} mrp={p.mrp} large />
            <p className="mt-1 text-xs text-slate-500">Inclusive of all taxes</p>
            <div className="mt-2"><StockNote stock={p.stock} /></div>
          </div>

          {offers.length > 0 && (
            <div>
              <p className="mb-2 font-semibold">Available offers</p>
              <ul className="space-y-1.5 text-sm">
                {offers.map((c) => (
                  <li key={c.code} className="flex gap-2"><Tag size={16} className="mt-0.5 shrink-0 text-green-600" />
                    <span><b>{c.code}</b>: {c.description}</span></li>
                ))}
              </ul>
            </div>
          )}

          <Delivery productId={p.id} />

          <div className="flex flex-col gap-2 sm:flex-row sm:gap-8">
            <p className="w-24 shrink-0 text-sm text-slate-500">Highlights</p>
            <ul className="list-disc space-y-1 pl-4 text-sm">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-8">
            <p className="w-24 shrink-0 text-sm text-slate-500">Services</p>
            <ul className="space-y-1.5 text-sm">
              <li className="flex items-center gap-2"><RotateCcw size={15} className="text-brand-600" /> 7 day replacement policy</li>
              <li className="flex items-center gap-2"><Truck size={15} className="text-brand-600" /> Free delivery on orders above ₹499</li>
              <li className="flex items-center gap-2"><ShieldCheck size={15} className="text-brand-600" /> Cash on Delivery available</li>
            </ul>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-8">
            <p className="w-24 shrink-0 text-sm text-slate-500">Description</p>
            <p className="text-sm leading-relaxed">{p.description}</p>
          </div>

          <div className="rounded border">
            <p className="border-b px-4 py-3 text-lg font-semibold">Specifications</p>
            <table className="w-full text-sm">
              <tbody>
                {Object.entries(p.specs).map(([k, v]) => (
                  <tr key={k} className="border-b last:border-0"><td className="w-1/3 px-4 py-2.5 text-slate-500">{k}</td><td className="px-4 py-2.5">{v}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded border">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="text-lg font-semibold">Ratings & Reviews</p>
              <Rating value={p.rating} count={p.rating_count} />
            </div>
            {p.reviews.length === 0 && <p className="px-4 py-6 text-sm text-slate-500">No written reviews yet. Customers who buy this item can review it.</p>}
            {p.reviews.map((r) => (
              <div key={r.id} className="border-b px-4 py-3 last:border-0">
                <div className="flex items-center gap-2"><Rating value={r.rating} small /><p className="text-sm font-semibold">{r.title}</p></div>
                <p className="mt-1 text-sm text-slate-700">{r.body}</p>
                <p className="mt-1 text-xs text-slate-400">{r.is_sample ? 'Sample review (seed data)' : r.author} · {date(r.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ProductRail title="Similar products" products={p.similar} to={`/products?category=${p.category_id}`} />
    </div>
  );
}
