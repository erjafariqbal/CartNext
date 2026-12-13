import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, Lock, Plus, Tag, Wallet } from 'lucide-react';
import { load } from '@cashfreepayments/cashfree-js';
import { addressAPI, cartAPI, couponAPI, ordersAPI, paymentAPI } from '../api.js';
import { toast, useAuthStore, useCartStore } from '../store.js';
import { errorText, img, inr } from '../format.js';
import AddressForm from '../components/AddressForm';
import PriceDetails from '../components/PriceDetails';
import { Img, Spinner } from '../components/ui.jsx';

function Step({ n, title, done, summary, open, onEdit, children }) {
  return (
    <section className="panel overflow-hidden">
      <div className={`flex items-center gap-3 px-5 py-3.5 ${open ? 'bg-brand-600 text-white' : ''}`}>
        <span className={`flex h-6 w-6 items-center justify-center rounded text-xs font-bold ${open ? 'bg-white text-brand-700' : 'bg-slate-100 text-brand-700'}`}>{n}</span>
        <div className="flex-1">
          <p className={`text-sm font-semibold uppercase ${open ? '' : 'text-slate-500'}`}>{title} {done && !open && <CheckCircle2 size={14} className="ml-1 inline text-brand-600" />}</p>
          {!open && summary && <p className="mt-0.5 text-sm text-slate-800">{summary}</p>}
        </div>
        {!open && done && onEdit && <button onClick={onEdit} className="btn-outline px-4 py-1.5 text-xs">CHANGE</button>}
      </div>
      {open && children}
    </section>
  );
}

export default function Checkout() {
  const user = useAuthStore((s) => s.user);
  const setCart = useCartStore((s) => s.setCart);
  const navigate = useNavigate();

  const [step, setStep] = useState(2);
  const [summary, setSummary] = useState(null);
  const [addresses, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [coupons, setCoupons] = useState([]);
  const [method, setMethod] = useState('CASHFREE');
  const [cashfreeEnabled, setCashfreeEnabled] = useState(false);
  const [placing, setPlacing] = useState(false);

  const loadSummary = (code) => cartAPI.get(code).then(({ data }) => { setSummary(data); setCart(data); return data; });

  useEffect(() => {
    loadSummary();
    addressAPI.list().then(({ data }) => {
      setAddresses(data);
      setAddressId(data.find((a) => a.is_default)?.id || data[0]?.id || null);
      if (!data.length) setAdding(true);
    });
    couponAPI.list().then(({ data }) => setCoupons(data.filter((c) => !c.expired))).catch(() => {});
    paymentAPI.config().then(({ data }) => {
      setCashfreeEnabled(data.cashfreeEnabled);
      if (!data.cashfreeEnabled) setMethod('COD');
    }).catch(() => setMethod('COD'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyCoupon = async (code) => {
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(c)) return toast('Enter a valid coupon code', 'error');
    const data = await loadSummary(c);
    if (data.couponError) {
      toast(data.couponError, 'error');
      setCoupon('');
      loadSummary();
    } else {
      setCoupon(c);
      setCouponInput(c);
      toast(`${c} applied. You save ${inr(data.couponDiscount)}`, 'success');
    }
  };
  const removeCoupon = () => { setCoupon(''); setCouponInput(''); loadSummary(); };

  const placeOrder = async () => {
    setPlacing(true);
    try {
      const { data } = await ordersAPI.place({ addressId, paymentMethod: method, ...(coupon ? { couponCode: coupon } : {}) });
      if (method === 'COD') {
        loadSummary().catch(() => {});
        navigate(`/order-confirmation?order_id=${data.orderId}`, { replace: true });
        return;
      }
      // Cashfree sandbox checkout in a popup. Payment result is confirmed by our server, not by the popup.
      const cashfree = await load({ mode: 'sandbox' });
      const result = await cashfree.checkout({ paymentSessionId: data.paymentSessionId, redirectTarget: '_modal' });
      if (result?.redirect) return; // Cashfree is redirecting to the return URL itself
      navigate(`/order-confirmation?order_id=${data.orderId}`, { replace: true });
    } catch (err) {
      toast(errorText(err, 'Could not place the order'), 'error');
      loadSummary(coupon || undefined).catch(() => {});
    } finally {
      setPlacing(false);
    }
  };

  if (!summary || !addresses) return <Spinner />;
  if (!summary.lines.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-lg font-semibold">Your cart is empty</p>
        <Link to="/products" className="btn-primary mt-4">Continue shopping</Link>
      </div>
    );
  }

  const address = addresses.find((a) => a.id === addressId);
  const blocked = summary.lines.some((l) => l.stock === 0 || l.quantity > l.stock);

  return (
    <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <Step n={1} title="Login" done summary={user ? `${user.name} · ${user.email}` : 'Logged in'} />

        <Step n={2} title="Delivery address" open={step === 2} done={!!address} onEdit={() => setStep(2)}
          summary={address && `${address.name}, ${address.line1}, ${address.city} - ${address.pincode}`}>
          <div className="divide-y">
            {addresses.map((a) => (
              <label key={a.id} className={`flex cursor-pointer gap-3 px-5 py-4 ${addressId === a.id ? 'bg-brand-50/60' : ''}`}>
                <input type="radio" name="address" className="mt-1 accent-brand-600" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                <div className="flex-1 text-sm">
                  <p className="font-semibold">{a.name} <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{a.type}</span> <span className="ml-2">{a.phone}</span></p>
                  <p className="mt-1 text-slate-600">{a.line1}{a.landmark ? `, near ${a.landmark}` : ''}, {a.city}, {a.state} - <b>{a.pincode}</b></p>
                  {addressId === a.id && <button type="button" onClick={() => setStep(3)} className="btn-coral mt-3 px-8">DELIVER HERE</button>}
                </div>
              </label>
            ))}
            {adding ? (
              <AddressForm onCancel={addresses.length ? () => setAdding(false) : undefined}
                onSaved={(d) => { setAddresses(d.addresses); setAddressId(d.id); setAdding(false); }} />
            ) : (
              <button onClick={() => setAdding(true)} className="flex w-full items-center gap-2 px-5 py-4 text-sm font-semibold text-brand-700"><Plus size={16} /> Add a new address</button>
            )}
          </div>
        </Step>

        <Step n={3} title="Order summary" open={step === 3} done={step > 3} onEdit={() => setStep(3)} summary={step > 3 && `${summary.itemCount} item(s)`}>
          <div className="divide-y">
            {summary.lines.map((l) => (
              <div key={l.product_id} className="flex gap-4 px-5 py-4">
                <Img src={img(l.image, 120)} alt={l.name} className="h-20 w-20 rounded object-cover" />
                <div className="text-sm">
                  <p className="font-medium">{l.name}</p>
                  <p className="mt-1 text-slate-500">Qty: {l.quantity}</p>
                  <p className="mt-1"><b>{inr(l.price * l.quantity)}</b> <span className="text-slate-400 line-through">{inr(l.mrp * l.quantity)}</span></p>
                  {l.quantity > l.stock && <p className="text-red-600">{l.stock === 0 ? 'Out of stock' : `Only ${l.stock} left`}. Update your cart.</p>}
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between px-5 py-4">
              <p className="text-sm text-slate-600">Order confirmation will be shown on screen (no emails are sent).</p>
              <button disabled={blocked} onClick={() => setStep(4)} className="btn-coral px-8">CONTINUE</button>
            </div>
          </div>
        </Step>

        <Step n={4} title="Payment options" open={step === 4}>
          <div className="divide-y text-sm">
            <label className={`flex gap-3 px-5 py-4 ${cashfreeEnabled ? 'cursor-pointer' : 'opacity-60'}`}>
              <input type="radio" name="pay" disabled={!cashfreeEnabled} checked={method === 'CASHFREE'} onChange={() => setMethod('CASHFREE')} className="mt-1 accent-brand-600" />
              <div>
                <p className="flex items-center gap-2 font-semibold"><CreditCard size={16} /> UPI, Cards, Net Banking, Wallets <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">CASHFREE SANDBOX</span></p>
                <p className="mt-1 text-slate-500">{cashfreeEnabled ? 'Opens the Cashfree test checkout. Use Cashfree test cards or test UPI IDs; no real money moves.' : 'Not set up: add your Cashfree sandbox keys to server/.env and restart the API.'}</p>
              </div>
            </label>
            <label className="flex cursor-pointer gap-3 px-5 py-4">
              <input type="radio" name="pay" checked={method === 'COD'} onChange={() => setMethod('COD')} className="mt-1 accent-brand-600" />
              <div>
                <p className="flex items-center gap-2 font-semibold"><Wallet size={16} /> Cash on Delivery</p>
                <p className="mt-1 text-slate-500">Pay when your (pretend) order arrives.</p>
              </div>
            </label>
            <div className="px-5 py-4">
              <button disabled={placing || blocked || !addressId} onClick={placeOrder} className="btn-coral w-full py-3.5 sm:w-auto sm:px-12">
                <Lock size={16} /> {placing ? 'Please wait…' : method === 'COD' ? `CONFIRM ORDER · ${inr(summary.total)}` : `PAY ${inr(summary.total)}`}
              </button>
            </div>
          </div>
        </Step>
      </div>

      <div className="space-y-3 lg:sticky lg:top-32 lg:self-start">
        <div className="panel p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Tag size={16} className="text-green-600" /> Apply coupon</p>
          {coupon ? (
            <div className="flex items-center justify-between rounded border border-dashed border-green-600 bg-green-50 px-3 py-2 text-sm">
              <span><b>{coupon}</b> applied</span>
              <button onClick={removeCoupon} className="text-xs font-semibold text-red-600">REMOVE</button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); applyCoupon(couponInput); }} className="flex gap-2">
              <input className="input uppercase" placeholder="Enter coupon code" maxLength={20} value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
              <button className="btn-primary">Apply</button>
            </form>
          )}
          {!coupon && coupons.length > 0 && (
            <ul className="mt-3 space-y-2 text-xs">
              {coupons.map((c) => (
                <li key={c.code} className="flex items-start justify-between gap-2 rounded bg-slate-50 p-2">
                  <span><b className="text-slate-800">{c.code}</b><br /><span className="text-slate-500">{c.description}</span></span>
                  <button onClick={() => applyCoupon(c.code)} className="shrink-0 font-semibold text-brand-700">APPLY</button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <PriceDetails s={summary} />
      </div>
    </div>
  );
}
