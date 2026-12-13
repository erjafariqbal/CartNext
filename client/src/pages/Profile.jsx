import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, KeyRound, LayoutDashboard, MapPin, Package, ShoppingCart, Tag, User } from 'lucide-react';
import { addressAPI, authAPI, couponAPI, ordersAPI } from '../api.js';
import { toast, useAuthStore, useCartStore, useWishlistStore } from '../store.js';
import { STATUS, date, errorText, inr } from '../format.js';
import AddressForm from '../components/AddressForm';
import { Spinner } from '../components/ui.jsx';

const TABS = [
  ['overview', LayoutDashboard, 'Dashboard'],
  ['profile', User, 'Profile information'],
  ['addresses', MapPin, 'Manage addresses'],
  ['coupons', Tag, 'My coupons'],
  ['security', KeyRound, 'Password & security'],
];

function Overview() {
  const user = useAuthStore((s) => s.user);
  const cartCount = useCartStore((s) => s.cart?.itemCount || 0);
  const wishCount = useWishlistStore((s) => s.ids.length);
  const [orders, setOrders] = useState(null);
  useEffect(() => { ordersAPI.list().then(({ data }) => setOrders(data)).catch(() => setOrders([])); }, []);
  if (!orders) return <Spinner />;
  const valid = orders.filter((o) => !['CANCELLED', 'PAYMENT_FAILED', 'PENDING_PAYMENT'].includes(o.status));
  const saved = valid.reduce((s, o) => s + (o.items_mrp - o.items_price) + o.coupon_discount, 0);
  const stats = [
    [Package, 'Orders', valid.length, '/orders'],
    [ShoppingCart, 'In cart', cartCount, '/cart'],
    [Heart, 'Wishlist', wishCount, '/wishlist'],
    [Tag, 'Total saved', inr(saved), null],
  ];
  return (
    <div className="space-y-4">
      <p className="text-lg">Hello, <b>{user?.name}</b></p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([Icon, label, value, to]) => {
          const body = <><Icon size={20} className="text-brand-600" /><p className="mt-2 text-2xl font-semibold">{value}</p><p className="text-xs text-slate-500">{label}</p></>;
          return to ? <Link key={label} to={to} className="rounded-lg border p-4 hover:border-brand-500">{body}</Link> : <div key={label} className="rounded-lg border p-4">{body}</div>;
        })}
      </div>
      <div>
        <p className="mb-2 font-semibold">Recent orders</p>
        {orders.length === 0 && <p className="text-sm text-slate-500">No orders yet.</p>}
        <ul className="divide-y rounded-lg border text-sm">
          {orders.slice(0, 5).map((o) => (
            <li key={o.id}><Link to={`/orders/${o.id}`} className="flex justify-between gap-2 px-4 py-3 hover:bg-slate-50">
              <span className="truncate">{o.items[0]?.name}{o.items.length > 1 ? ` + ${o.items.length - 1}` : ''}</span>
              <span className="shrink-0 text-slate-500">{date(o.created_at)}</span>
              <span className={`w-32 shrink-0 text-right font-medium ${STATUS[o.status]?.tone}`}>{STATUS[o.status]?.label}</span>
            </Link></li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ProfileInfo() {
  const { user, setUser } = useAuthStore();
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const save = async (e) => {
    e.preventDefault();
    try {
      const { data } = await authAPI.updateProfile(f);
      setUser(data);
      toast('Profile updated', 'success');
    } catch (err) { toast(errorText(err), 'error'); }
  };
  return (
    <form onSubmit={save} className="grid max-w-lg gap-4">
      <div><label className="label" htmlFor="p-name">Full name</label><input id="p-name" className="input" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div><label className="label" htmlFor="p-email">Email address</label><input id="p-email" className="input bg-slate-50" value={user?.email || ''} disabled /></div>
      <div><label className="label" htmlFor="p-phone">Mobile number</label><input id="p-phone" className="input" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></div>
      <button className="btn-primary w-fit px-8">Save</button>
    </form>
  );
}

function Addresses() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | address
  const load = () => addressAPI.list().then(({ data }) => setList(data));
  useEffect(() => { load(); }, []);
  const act = async (fn, msg) => { try { setList((await fn()).data); toast(msg); } catch (err) { toast(errorText(err), 'error'); } };
  if (!list) return <Spinner />;
  return (
    <div className="space-y-3">
      {editing === 'new' ? <AddressForm onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); toast('Address saved', 'success'); }} />
        : <button onClick={() => setEditing('new')} className="btn-outline w-full justify-start">+ Add a new address</button>}
      {list.map((a) => editing?.id === a.id
        ? <AddressForm key={a.id} initial={a} onCancel={() => setEditing(null)} onSaved={(d) => { setList(d); setEditing(null); toast('Address updated', 'success'); }} />
        : (
          <div key={a.id} className="rounded-lg border p-4 text-sm">
            <p className="font-semibold">{a.name} <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{a.type}</span> {a.is_default ? <span className="ml-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] text-brand-700">DEFAULT</span> : null} <span className="ml-2">{a.phone}</span></p>
            <p className="mt-1 text-slate-600">{a.line1}, {a.city}, {a.state} - {a.pincode}</p>
            <div className="mt-2 flex gap-4 text-xs font-semibold text-brand-700">
              <button onClick={() => setEditing(a)}>EDIT</button>
              {!a.is_default && <button onClick={() => act(() => addressAPI.makeDefault(a.id), 'Default address updated')}>MAKE DEFAULT</button>}
              <button className="text-red-600" onClick={() => window.confirm('Delete this address?') && act(() => addressAPI.remove(a.id), 'Address deleted')}>DELETE</button>
            </div>
          </div>
        ))}
    </div>
  );
}

function Coupons() {
  const [list, setList] = useState(null);
  useEffect(() => { couponAPI.list().then(({ data }) => setList(data)); }, []);
  if (!list) return <Spinner />;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {list.map((c) => (
        <div key={c.code} className={`rounded-lg border-2 border-dashed p-4 ${c.expired ? 'border-slate-200 opacity-60' : 'border-green-500'}`}>
          <p className="font-mono text-lg font-bold">{c.code}</p>
          <p className="mt-1 text-sm">{c.description}</p>
          <p className="mt-2 text-xs text-slate-500">{c.expired ? 'Expired' : `Valid till ${date(c.expires_at)}`}{c.first_order_only ? ' · First order only' : ''}</p>
        </div>
      ))}
    </div>
  );
}

function Security() {
  const login = useAuthStore((s) => s.login);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const change = async (e) => {
    e.preventDefault();
    try {
      const { data } = await authAPI.changePassword(f);
      login(data.token, user);
      setF({ currentPassword: '', newPassword: '' });
      toast(data.message, 'success');
    } catch (err) { toast(errorText(err), 'error'); }
  };
  const logoutAll = async () => {
    await authAPI.logoutAll().catch(() => {});
    logout();
    navigate('/login');
  };
  return (
    <div className="max-w-lg space-y-6">
      <form onSubmit={change} className="grid gap-3">
        <p className="font-semibold">Change password</p>
        <input className="input" type="password" autoComplete="current-password" placeholder="Current password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} required />
        <input className="input" type="password" autoComplete="new-password" placeholder="New password (8+ chars, a letter and a number)" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} required minLength={8} />
        <button className="btn-primary w-fit px-8">Update password</button>
      </form>
      <div className="border-t pt-4">
        <p className="font-semibold">Log out of all devices</p>
        <p className="mb-3 text-sm text-slate-500">Ends every session, including this one.</p>
        <button onClick={logoutAll} className="btn-outline">Log out everywhere</button>
      </div>
    </div>
  );
}

export default function Profile() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview';
  const View = { overview: Overview, profile: ProfileInfo, addresses: Addresses, coupons: Coupons, security: Security }[tab];
  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 py-4 md:grid-cols-[240px_1fr]">
      <nav className="panel h-fit overflow-hidden">
        {TABS.map(([k, Icon, label]) => (
          <button key={k} onClick={() => setParams(k === 'overview' ? {} : { tab: k })}
            className={`flex w-full items-center gap-3 border-l-4 px-4 py-3 text-left text-sm ${tab === k ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-transparent hover:bg-slate-50'}`}>
            <Icon size={16} /> {label}
          </button>
        ))}
        <Link to="/orders" className="flex items-center gap-3 border-l-4 border-transparent px-4 py-3 text-sm hover:bg-slate-50"><Package size={16} /> My orders</Link>
        <Link to="/wishlist" className="flex items-center gap-3 border-l-4 border-transparent px-4 py-3 text-sm hover:bg-slate-50"><Heart size={16} /> Wishlist</Link>
      </nav>
      <section className="panel p-5"><h1 className="mb-4 text-lg font-semibold">{TABS.find(([k]) => k === tab)[2]}</h1><View /></section>
    </div>
  );
}
