import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Package, ShoppingCart, Zap } from 'lucide-react';
import { useWishlistStore } from '../store.js';
import useShop from '../useShop.js';
import { img } from '../format.js';
import { Assured, Img, Price, Rating, StockNote } from './ui.jsx';

export default function ProductCard({ product, compact }) {
  const inWishlist = useWishlistStore((s) => s.ids.includes(product.id));
  const { goToCart, buyNow, toggleWishlist } = useShop();
  const out = product.stock === 0;
  const off = Math.round(((product.mrp - product.price) / product.mrp) * 100);

  const act = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(); };

  return (
    <Link to={`/product/${product.id}`} className="group relative flex flex-col rounded-2xl bg-white p-3 ring-1 ring-slate-100 transition hover:-translate-y-1 hover:shadow-lg">
      <button onClick={act(() => toggleWishlist(product.id))} aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-1.5 shadow">
        <Heart size={18} className={inWishlist ? 'fill-coral-500 text-coral-500' : 'text-slate-400'} />
      </button>
      <div className="relative aspect-square overflow-hidden rounded-xl bg-slate-50">
        <Img src={img(product.image, 400)} alt={product.name}
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${out ? 'opacity-50 grayscale' : ''}`} />
        {off > 0 && <span className="absolute left-2 top-2 rounded-full bg-gradient-to-r from-coral-500 to-[#fb923c] px-2 py-0.5 text-[11px] font-bold text-white shadow">{off}% OFF</span>}
        {out && <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded bg-white px-3 py-1 text-xs font-bold text-red-600 shadow">OUT OF STOCK</span>}
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1.5">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-600">{product.brand}</p>
        <h3 className="line-clamp-2 text-sm font-medium text-slate-800 group-hover:text-brand-700">{product.name}</h3>
        <div className="flex items-center gap-2">
          <Rating value={product.rating} count={product.rating_count} small />
          {product.assured && <Assured />}
        </div>
        <Price price={product.price} mrp={product.mrp} />
        {product.stock <= 5 && <StockNote stock={product.stock} />}
        {!compact && (
          <div className="mt-auto grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
            <button disabled={out} onClick={act(() => goToCart(product.id))} className="btn-outline whitespace-nowrap px-2 py-2 text-xs">
              <ShoppingCart size={14} /> Add to Cart
            </button>
            <button disabled={out} onClick={act(() => buyNow(product.id))} className="btn-coral whitespace-nowrap px-2 py-2 text-xs">
              <Zap size={14} /> Buy Now
            </button>
          </div>
        )}
      </div>
    </Link>
  );
}

export function ProductRail({ title, subtitle, products, to, icon: Icon = Package }) {
  if (!products?.length) return null;
  return (
    <section className="panel p-4">
      <div className="mb-3 flex items-end justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-bright text-white"><Icon size={20} /></span>
          <div>
            <h2 className="bg-gradient-to-r from-brand-700 to-brand-500 bg-clip-text text-lg font-extrabold text-transparent">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {to && <Link to={to} className="btn shrink-0 bg-brand-50 px-3 py-1.5 text-xs text-brand-700 hover:bg-brand-100">View all <ArrowRight size={14} /></Link>}
      </div>
      <div className="scrollbar-none -mx-1 flex snap-x gap-3 overflow-x-auto px-1 py-1.5">
        {products.map((p) => (
          <div key={p.id} className="w-52 shrink-0 snap-start"><ProductCard product={p} compact /></div>
        ))}
      </div>
    </section>
  );
}
