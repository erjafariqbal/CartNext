import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { productsAPI } from '../api.js';
import { ProductRail } from '../components/ProductCard';
import { Img, Spinner } from '../components/ui.jsx';
import { img } from '../format.js';

const BANNERS = [
  { title: 'Phones for every budget', text: 'Extra 15% off with code TECH15', to: '/products?category=mobiles', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9', bg: 'from-brand-900 to-brand-600' },
  { title: 'Wardrobe refresh', text: 'Up to 60% off + STYLE25 on Fashion & Beauty', to: '/products?category=fashion', image: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea', bg: 'from-coral-600 to-amber-500' },
  { title: 'Make home cosier', text: 'Furniture & kitchen deals from ₹1,299', to: '/products?category=home-kitchen', image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc', bg: 'from-slate-900 to-slate-600' },
  { title: 'New here?', text: 'WELCOME10 gets you 10% off your first order', to: '/products?sort=discount', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e', bg: 'from-indigo-900 to-violet-600' },
];

function Carousel() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % BANNERS.length), 5000);
    return () => clearInterval(t);
  }, []);
  const b = BANNERS[i];
  return (
    <div className={`relative overflow-hidden rounded-lg bg-gradient-to-r ${b.bg} text-white`}>
      <Link to={b.to} className="flex h-56 items-center justify-between gap-6 px-8 sm:h-64 sm:px-14">
        <div className="max-w-md">
          <p className="text-3xl font-bold sm:text-4xl">{b.title}</p>
          <p className="mt-2 text-sm text-white/85 sm:text-base">{b.text}</p>
          <span className="mt-5 inline-block rounded-md bg-white px-4 py-2 text-sm font-semibold text-slate-900">Shop now</span>
        </div>
        <Img src={img(b.image, 500)} alt="" className="hidden h-48 w-48 rounded-full object-cover shadow-2xl ring-4 ring-white/30 sm:block" />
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
      <section className="panel grid grid-cols-4 gap-2 p-4 sm:grid-cols-8">
        {categories.map((c) => (
          <Link key={c.id} to={`/products?category=${c.id}`} className="group flex flex-col items-center gap-2 text-center">
            <Img src={img(c.image, 160)} alt="" className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-100 transition group-hover:ring-brand-500 sm:h-20 sm:w-20" />
            <span className="text-xs font-medium text-slate-700 group-hover:text-brand-700">{c.name}</span>
          </Link>
        ))}
      </section>
      {!data ? <Spinner /> : (
        <>
          <ProductRail title="Deals of the Day" subtitle="Biggest discounts right now" products={data.deals} to="/products?sort=discount" />
          <ProductRail title="Hurry, almost gone" subtitle="Limited stock left" products={data.hurry} />
          <ProductRail title="Top rated" subtitle="Loved by shoppers" products={data.topRated} to="/products?sort=rating" />
          {data.byCategory.map(({ category, products }) => (
            <ProductRail key={category.id} title={`Best of ${category.name}`} products={products} to={`/products?category=${category.id}`} />
          ))}
        </>
      )}
    </div>
  );
}
