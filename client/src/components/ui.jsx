import { Star, Loader2, ShieldCheck } from 'lucide-react';
import { inr } from '../format.js';
import { useToastStore } from '../store.js';

export function Rating({ value, count, small }) {
  const tone = value >= 4 ? 'bg-green-600' : value >= 3 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold text-white ${tone}`}>
        {Number(value).toFixed(1)} <Star size={small ? 10 : 12} fill="currentColor" />
      </span>
      {count !== undefined && <span className="text-xs text-slate-500">({Number(count).toLocaleString('en-IN')})</span>}
    </span>
  );
}

export function Price({ price, mrp, large }) {
  const off = Math.round(((mrp - price) / mrp) * 100);
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className={`font-extrabold text-slate-900 ${large ? 'text-3xl' : 'text-lg'}`}>{inr(price)}</span>
      {mrp > price && <span className={`text-slate-400 line-through ${large ? 'text-base' : 'text-sm'}`}>{inr(mrp)}</span>}
      {off > 0 && <span className={`font-semibold text-green-700 ${large ? 'text-base' : 'text-sm'}`}>{off}% off</span>}
    </div>
  );
}

export function StockNote({ stock }) {
  if (stock === 0) return <p className="text-sm font-semibold text-red-600">Out of stock</p>;
  if (stock <= 5) return <p className="text-sm font-semibold text-coral-600">Hurry, only {stock} left!</p>;
  return null;
}

export function Assured() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">
      <ShieldCheck size={12} /> Nest Assured
    </span>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
      <Loader2 className="animate-spin" size={20} /> {label}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, action }) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-16 text-center">
      {Icon && <Icon size={56} className="text-brand-500" strokeWidth={1.3} />}
      <h2 className="text-lg font-semibold">{title}</h2>
      {text && <p className="max-w-sm text-sm text-slate-500">{text}</p>}
      {action}
    </div>
  );
}

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`rounded-md px-4 py-2.5 text-sm font-medium text-white shadow-lg ${
          t.tone === 'error' ? 'bg-red-600' : t.tone === 'success' ? 'bg-slate-900' : 'bg-slate-700'}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

// Image with a neutral fallback if the photo CDN is unreachable.
export function Img({ src, alt, className }) {
  return (
    <img src={src} alt={alt} loading="lazy" className={className}
      onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/images/placeholder.svg'; }} />
  );
}
