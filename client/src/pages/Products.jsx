import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, PackageSearch } from 'lucide-react';
import { productsAPI } from '../api.js';
import ProductCard from '../components/ProductCard';
import { Empty, Spinner } from '../components/ui.jsx';
import { inr } from '../format.js';

const SORTS = [
  ['relevance', 'Relevance'],
  ['popularity', 'Popularity'],
  ['price_asc', 'Price: Low to High'],
  ['price_desc', 'Price: High to Low'],
  ['newest', 'Newest First'],
  ['discount', 'Discount'],
  ['rating', 'Customer Rating'],
];
const PRICE_BANDS = [[0, 999], [1000, 4999], [5000, 19999], [20000, 49999], [50000, 200000]];
const FILTER_KEYS = ['category', 'q', 'brands', 'minPrice', 'maxPrice', 'minRating', 'minDiscount', 'inStock', 'assured', 'sort', 'page'];

function Section({ title, children }) {
  return (
    <div className="border-b px-4 py-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <div className="space-y-2 text-sm">{children}</div>
    </div>
  );
}

function Check({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-brand-600" /> {children}
    </label>
  );
}

export default function Products({ categories }) {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [priceDraft, setPriceDraft] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });

  const get = (k) => params.get(k) || '';
  const brands = get('brands') ? get('brands').split(',') : [];

  useEffect(() => {
    const query = {};
    for (const k of FILTER_KEYS) if (params.get(k)) query[k] = params.get(k);
    setData(null);
    setError('');
    productsAPI.list(query).then(({ data }) => setData(data)).catch(() => setError('Could not load products. Is the API running?'));
    setPriceDraft({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  }, [params]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === '' || v === null || v === undefined || v === false) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const toggleBrand = (b) => {
    const set = new Set(brands);
    set.has(b) ? set.delete(b) : set.add(b);
    update({ brands: [...set].join(',') });
  };

  const category = categories.find((c) => c.id === get('category'));
  const title = get('q') ? `Results for “${get('q')}”` : category?.name || 'All products';

  const chips = [
    get('category') && ['category', category?.name || get('category')],
    get('q') && ['q', `“${get('q')}”`],
    ...brands.map((b) => ['brand:' + b, b]),
    (get('minPrice') || get('maxPrice')) && ['price', `${inr(get('minPrice') || 0)} – ${get('maxPrice') ? inr(get('maxPrice')) : 'any'}`],
    get('minRating') && ['minRating', `${get('minRating')}★ & above`],
    get('minDiscount') && ['minDiscount', `${get('minDiscount')}% or more off`],
    get('inStock') && ['inStock', 'In stock only'],
    get('assured') && ['assured', 'Nest Assured'],
  ].filter(Boolean);

  const removeChip = (key) => {
    if (key.startsWith('brand:')) return toggleBrand(key.slice(6));
    if (key === 'price') return update({ minPrice: '', maxPrice: '' });
    update({ [key]: '' });
  };

  const filters = (
    <aside className="panel h-fit text-slate-700">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <p className="font-semibold">Filters</p>
        {chips.length > 0 && <button onClick={() => setParams(get('q') ? { q: get('q') } : {})} className="text-xs font-semibold text-brand-700">CLEAR ALL</button>}
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b px-4 py-3">
          {chips.map(([k, label]) => (
            <button key={k} onClick={() => removeChip(k)} className="chip hover:border-red-400"><X size={12} /> {label}</button>
          ))}
        </div>
      )}
      <Section title="Category">
        {categories.map((c) => (
          <label key={c.id} className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="category" checked={get('category') === c.id} onChange={() => update({ category: c.id, brands: '' })} className="accent-brand-600" />
            {c.name}
          </label>
        ))}
      </Section>
      <Section title="Price">
        {PRICE_BANDS.map(([min, max]) => (
          <label key={min} className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="price" checked={get('minPrice') === String(min) && get('maxPrice') === String(max)}
              onChange={() => update({ minPrice: String(min), maxPrice: String(max) })} className="accent-brand-600" />
            {max >= 200000 ? `Over ${inr(min)}` : `${inr(min)} – ${inr(max)}`}
          </label>
        ))}
        <form className="flex items-center gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); update({ minPrice: priceDraft.min, maxPrice: priceDraft.max }); }}>
          <input className="input px-2 py-1.5" inputMode="numeric" placeholder="Min" value={priceDraft.min}
            onChange={(e) => setPriceDraft({ ...priceDraft, min: e.target.value.replace(/\D/g, '').slice(0, 7) })} />
          <span>–</span>
          <input className="input px-2 py-1.5" inputMode="numeric" placeholder="Max" value={priceDraft.max}
            onChange={(e) => setPriceDraft({ ...priceDraft, max: e.target.value.replace(/\D/g, '').slice(0, 7) })} />
          <button className="btn-primary px-3 py-1.5">Go</button>
        </form>
      </Section>
      {data?.facets?.brands?.length > 0 && (
        <Section title="Brand">
          {data.facets.brands.map((b) => (
            <Check key={b.name} checked={brands.includes(b.name)} onChange={() => toggleBrand(b.name)}>
              {b.name} <span className="text-xs text-slate-400">({b.count})</span>
            </Check>
          ))}
        </Section>
      )}
      <Section title="Customer ratings">
        {['4', '3'].map((r) => (
          <Check key={r} checked={get('minRating') === r} onChange={() => update({ minRating: get('minRating') === r ? '' : r })}>{r}★ & above</Check>
        ))}
      </Section>
      <Section title="Discount">
        {['10', '30', '50'].map((d) => (
          <Check key={d} checked={get('minDiscount') === d} onChange={() => update({ minDiscount: get('minDiscount') === d ? '' : d })}>{d}% or more</Check>
        ))}
      </Section>
      <Section title="Availability">
        <Check checked={!!get('inStock')} onChange={() => update({ inStock: get('inStock') ? '' : '1' })}>Exclude out of stock</Check>
        <Check checked={!!get('assured')} onChange={() => update({ assured: get('assured') ? '' : '1' })}>Nest Assured only</Check>
      </Section>
    </aside>
  );

  return (
    <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[260px_1fr]">
      <div className="hidden lg:block">{filters}</div>
      {showFilters && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4 lg:hidden" onClick={() => setShowFilters(false)}>
          <div onClick={(e) => e.stopPropagation()} className="mx-auto max-w-sm">{filters}
            <button onClick={() => setShowFilters(false)} className="btn-primary mt-3 w-full">Show results</button>
          </div>
        </div>
      )}

      <section className="min-w-0 space-y-3">
        <div className="panel px-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-lg font-semibold">{title}
              {data && <span className="ml-2 text-xs font-normal text-slate-500">({data.pagination.total} products)</span>}
            </h1>
            <button onClick={() => setShowFilters(true)} className="btn-outline px-3 py-1.5 lg:hidden"><SlidersHorizontal size={14} /> Filters</button>
          </div>
          <div className="scrollbar-none mt-2 flex gap-4 overflow-x-auto text-sm">
            <span className="py-2 font-medium text-slate-500">Sort by</span>
            {SORTS.map(([k, label]) => {
              const active = (get('sort') || 'relevance') === k;
              return (
                <button key={k} onClick={() => update({ sort: k === 'relevance' ? '' : k })}
                  className={`whitespace-nowrap border-b-2 py-2 ${active ? 'border-brand-600 font-semibold text-brand-700' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {error && <div className="panel p-6 text-center text-red-600">{error}</div>}
        {!data && !error && <Spinner />}
        {data && data.products.length === 0 && (
          <Empty icon={PackageSearch} title="No products match these filters" text="Try removing a filter or searching for something else."
            action={<button onClick={() => setParams({})} className="btn-primary">Clear filters</button>} />
        )}
        {data && data.products.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {data.products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
            {data.pagination.pages > 1 && (
              <div className="panel flex items-center justify-center gap-2 p-3 text-sm">
                {Array.from({ length: data.pagination.pages }, (_, i) => i + 1).map((n) => (
                  <button key={n} onClick={() => { update({ page: String(n) }); window.scrollTo(0, 0); }}
                    className={`h-8 w-8 rounded-full ${n === data.pagination.page ? 'bg-brand-600 text-white' : 'hover:bg-slate-100'}`}>{n}</button>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
