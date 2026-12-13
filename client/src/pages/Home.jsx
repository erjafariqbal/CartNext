import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock, Package, Star, Tag } from 'lucide-react';
import { productsAPI } from '../api.js';
import { ICONS } from '../components/Header.jsx';
import { ProductRail } from '../components/ProductCard';
import { Img, Spinner } from '../components/ui.jsx';
import { img } from '../format.js';

const BANNERS = [
  { title: 'Phones for every', highlight: 'budget', tag: 'MEGA TECH WEEK', off: '24% OFF', text: 'Extra 15% off with code TECH15', to: '/products?category=mobiles', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9' },
  { title: 'Wardrobe', highlight: 'refresh', tag: 'FASHION FEST', off: '60% OFF', text: 'Up to 60% off + STYLE25 on Fashion & Beauty', to: '/products?category=fashion', image: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea' },
  { title: 'Make home', highlight: 'cosier', tag: 'HOME MAKEOVER', off: '48% OFF', text: 'Furniture & kitchen deals from ₹1,299', to: '/products?category=home-kitchen', image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc' },
  { title: 'New', highlight: 'here?', tag: 'WELCOME OFFER', off: '10% OFF', text: 'WELCOME10 gets you 10% off your first order', to: '/products?sort=discount', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e' },
];

// Text matches the coupon descriptions in the store's catalog.
const COUPONS = [
  { code: 'WELCOME10', text: '10% off your first order, up to ₹500 (min. order ₹999)' },
  { code: 'STYLE25', text: '25% off Fashion & Beauty, up to ₹750 (min. ₹999)' },
  { code: 'TECH15', text: '15% off Mobiles & Electronics, up to ₹2,000 (min. ₹5,000)' },
];

const TILES = ['from-brand-600 to-brand-400', 'from-cyan-500 to-cyan-400', 'from-emerald-500 to-emerald-400', 'from-coral-500 to-[#fb923c]', 'from-sun-400 to-sun-300'];

function Carousel() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % BANNERS.length), 5000);
    return () => clearInterval(t);
  }, []);
  const b = BANNERS[i];
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-brand-bright text-white`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.22)_1.5px,transparent_1.5px)] [background-size:18px_18px]" />
      <Link to={b.to} className="relative flex h-60 items-center justify-between gap-6 px-8 sm:h-64 sm:px-14">
        <div className="max-w-md">
          <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold tracking-widest">{b.tag}</span>
          <p className="mt-2 text-3xl font-extrabold sm:text-4xl">{b.title} <span className="text-sun-300">{b.highlight}</span></p>
          <p className="mt-2 text-sm text-white sm:text-base">{b.text}</p>
          <span className="mt-4 inline-block rounded-full bg-sun-400 px-5 py-2 text-sm font-bold text-slate-900">Shop now</span>
        </div>
        <div className="relative hidden shrink-0 sm:block">
          <Img src={img(b.image, 500)} alt="" className="h-44 w-44 rotate-6 rounded-3xl object-cover shadow-2xl ring-4 ring-white/40" />
          <span className="absolute -left-6 -top-3 flex h-16 w-16 -rotate-12 items-center justify-center rounded-full bg-coral-500 px-2 text-center text-sm font-extrabold leading-tight shadow-lg">{b.off}</span>
        </div>
      </Link>
      <button aria-label="Previous banner" onClick={() => setI((i - 1 + BANNERS.length) % BANNERS.length)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/80 p-1.5 text-slate-800"><ChevronLeft size={18} /></button>
      <button aria-label="Next banner" onClick={() => setI((i + 1) % BANNERS.length)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/80 p-1.5 text-slate-800"><ChevronRight size={18} /></button>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
        {BANNERS.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6 bg-white' : 'w-1.5 bg-white/50'}`} />)}
      </div>
    </div>
  );
}

export default function Home({ categories }) {
  const [data, setData] = useState(null);
  useEffect(() => { productsAPI.home().then(({ data }) => setData(data)).catch(() => setData({ byCategory: [] })); }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-4">
      <Carousel />
      <section className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {categories.map((c, k) => {
          const Icon = ICONS[c.icon] || Package;
          return (
            <Link key={c.id} to={`/products?category=${c.id}`} className="group panel flex flex-col items-center gap-2 px-1 py-3 text-center transition hover:-translate-y-1 hover:shadow-lg">
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-white sm:h-14 sm:w-14 ${TILES[k % TILES.length]}`}><Icon size={26} /></span>
              <span className="text-xs font-medium text-slate-700 group-hover:text-brand-700">{c.name}</span>
            </Link>
          );
        })}
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        {COUPONS.map((x) => (
          <div key={x.code} className="rounded-2xl border-2 border-dashed border-brand-300 bg-white px-4 py-3">
            <p className="text-base font-extrabold tracking-wide text-coral-600">{x.code}</p>
            <p className="text-xs text-slate-600">{x.text}</p>
          </div>
        ))}
      </section>
      {!data ? <Spinner /> : (
        <>
          <ProductRail icon={Tag} title="Deals of the Day" subtitle="Biggest discounts right now" products={data.deals} to="/products?sort=discount" />
          <ProductRail icon={Clock} title="Hurry, almost gone" subtitle="Limited stock left" products={data.hurry} />
          <ProductRail icon={Star} title="Top rated" subtitle="Loved by shoppers" products={data.topRated} to="/products?sort=rating" />
          {data.byCategory.map(({ category, products }) => (
            <ProductRail key={category.id} icon={ICONS[category.icon]} title={`Best of ${category.name}`} products={products} to={`/products?category=${category.id}`} />
          ))}
        </>
      )}
    </div>
  );
}
