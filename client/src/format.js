export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

// Ask Unsplash's image CDN for a right-sized image.
export const img = (url, w = 400, zoom) => {
  if (!url?.startsWith('https://images.unsplash.com/')) return url;
  const z = zoom ? `&crop=focalpoint&fp-z=${zoom}&fp-x=0.5&fp-y=0.5` : '';
  return `${url}?auto=format&fit=crop&w=${w}&h=${w}&q=70${z}`;
};

export const date = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z').toLocaleDateString('en-IN', opts);

export const errorText = (err, fallback = 'Something went wrong') => err?.response?.data?.error || fallback;

export const STATUS = {
  PENDING_PAYMENT: { label: 'Awaiting payment', tone: 'text-amber-600' },
  PAYMENT_FAILED: { label: 'Payment failed', tone: 'text-red-600' },
  CONFIRMED: { label: 'Confirmed', tone: 'text-brand-600' },
  SHIPPED: { label: 'Shipped', tone: 'text-brand-600' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', tone: 'text-brand-600' },
  DELIVERED: { label: 'Delivered', tone: 'text-green-700' },
  CANCELLED: { label: 'Cancelled', tone: 'text-slate-500' },
};
