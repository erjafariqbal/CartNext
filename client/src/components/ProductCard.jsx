import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Zap } from 'lucide-react';
import { useWishlistStore } from '../store.js';
import useShop from '../useShop.js';
import { img } from '../format.js';
import { Assured, Img, Price, Rating, StockNote } from './ui.jsx';

export default function ProductCard({ product, compact }) {
  const inWishlist = useWishlistStore((s) => s.ids.includes(product.id));
  const { goToCart, buyNow, toggleWishlist } = useShop();
  const out = product.stock === 0;

  const act = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(); };

  return (
    <Link to={`/product/${product.id}`} className="group relative flex flex-col rounded-lg bg-white p-3 transition hover:shadow-lg">
      <button onClick={act(() => toggleWishlist(product.id))} aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-1.5 shadow">
        <Heart size={18} className={inWishlist ? 'fill-coral-500 text-coral-500' : 'text-slate-400'} />
      </button>
      <div className="relative aspect-square overflow-hidden rounded-md bg-slate-50">
        <Img src={img(product.image, 400)} alt={product.name}
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${out ? 'opacity-50 grayscale' : ''}`} />
        {out && <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded bg-white px-3 py-1 text-xs font-bold text-red-600 shadow">OUT OF STOCK</span>}
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1.5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{product.brand}</p>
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

export function ProductRail({ title, subtitle, products, to }) {
  if (!products?.length) return null;
  return (
    <section className="panel p-4">
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        {to && <Link to={to} className="btn-primary px-3 py-1.5 text-xs">View all</Link>}
      </div>
      <div className="scrollbar-none -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {products.map((p) => (
          <div key={p.id} className="w-52 shrink-0 snap-start"><ProductCard product={p} compact /></div>
        ))}
      </div>
    </section>
  );
}
