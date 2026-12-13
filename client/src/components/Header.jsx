import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronDown, Dumbbell, Headphones, Heart, Laptop, LogOut, Package, Search, Shirt, ShoppingCart,
  Smartphone, Sofa, Sparkles, Tag, User } from 'lucide-react';
import { productsAPI } from '../api.js';
import { useAuthStore, useCartStore } from '../store.js';
import { img } from '../format.js';

export const ICONS = { Smartphone, Laptop, Headphones, Shirt, Sofa, Sparkles, Dumbbell, BookOpen };

function SearchBox() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const box = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setItems([]); return; }
    const t = setTimeout(() => productsAPI.suggest(term).then(({ data }) => setItems(data)).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    setOpen(false);
    if (q.trim()) navigate(`/products?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <form onSubmit={submit} ref={box} className="relative w-full max-w-xl" role="search">
      <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} maxLength={80}
        placeholder="Search for phones, shoes, books and more" aria-label="Search products"
        className="w-full rounded-full border-0 bg-white py-2.5 pl-10 pr-24 text-sm text-slate-800 outline-none ring-2 ring-transparent focus:ring-coral-400" />
      <button type="submit" className="absolute right-1 top-1 bottom-1 rounded-full bg-coral-500 px-4 text-sm font-semibold text-white hover:bg-coral-600">Search</button>
      {open && items.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-2xl bg-white py-1 text-slate-700 shadow-xl">
          {items.map((it) => (
            <li key={it.id}>
              <Link to={`/product/${it.id}`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                <img src={img(it.image, 60)} alt="" className="h-8 w-8 rounded object-cover" />
                <span className="line-clamp-1">{it.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

function AccountMenu() {
  const { token, user, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  if (!token) {
    return <Link to="/login" className="rounded-full border-2 border-white px-5 py-1.5 text-sm font-semibold text-white hover:bg-white/15">Login</Link>;
  }
  const links = [
    ['/account', User, 'My Account'],
    ['/orders', Package, 'Orders'],
    ['/wishlist', Heart, 'Wishlist'],
    ['/account?tab=coupons', Tag, 'Coupons'],
  ];
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-1 rounded-full border-2 border-white px-3 py-1.5 text-sm font-semibold hover:bg-white/15" aria-expanded={open}>
        <User size={18} /> <span className="hidden max-w-[8rem] truncate sm:inline">{user?.name?.split(' ')[0] || 'Account'}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 w-52 pt-2">
          <ul className="overflow-hidden rounded-2xl bg-white py-1 text-sm text-slate-700 shadow-xl">
            {links.map(([to, Icon, label]) => (
              <li key={to}><Link to={to} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50"><Icon size={16} className="text-brand-600" />{label}</Link></li>
            ))}
            <li className="border-t">
              <button onClick={() => { logout(); setOpen(false); navigate('/'); }} className="flex w-full items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                <LogOut size={16} className="text-brand-600" /> Logout
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Header({ categories }) {
  const count = useCartStore((s) => s.cart?.itemCount || 0);
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  // NavLink ignores the query string, so the selected category is worked out here.
  const selected = pathname === '/products' ? params.get('category') : null;
  return (
    <header className="sticky top-0 z-40 shadow-md shadow-brand-700/20">
      <div className="bg-brand-bright text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="leading-none">
              <span className="block text-xl font-extrabold tracking-tight">Cart<span className="text-coral-400">Nest</span></span>
              <span className="text-[10px] italic text-white">test store · no real orders</span>
            </span>
          </Link>
          <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1"><SearchBox /></div>
          <nav className="ml-auto flex items-center gap-5 sm:ml-0">
            <AccountMenu />
            <Link to="/cart" className="relative flex items-center gap-1 rounded-full bg-white px-3 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              <ShoppingCart size={20} />
              {count > 0 && (
                <span className="absolute -left-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-sun-400 px-1 text-[11px] font-bold text-slate-900">{count}</span>
              )}
              <span className="hidden sm:inline">Cart</span>
            </Link>
          </nav>
        </div>
      </div>
      <nav className="scrollbar-none overflow-x-auto bg-white">
        <ul className="mx-auto flex max-w-7xl gap-2 px-4 py-2">
          {categories.map((c) => {
            const Icon = ICONS[c.icon] || Package;
            return (
              <li key={c.id}>
                <Link to={`/products?category=${c.id}`} aria-current={selected === c.id ? 'page' : undefined}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    selected === c.id ? 'bg-brand-600 text-white' : 'bg-brand-50 text-slate-700 hover:bg-brand-100 hover:text-brand-700'}`}>
                  <Icon size={16} className={selected === c.id ? 'text-white' : 'text-brand-600'} /> {c.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
