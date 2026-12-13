import { inr } from '../format.js';

export default function PriceDetails({ s, children }) {
  return (
    <div className="panel">
      <p className="border-b px-5 py-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Price details</p>
      <dl className="space-y-3 px-5 py-4 text-sm">
        <div className="flex justify-between"><dt>Price ({s.itemCount} item{s.itemCount === 1 ? '' : 's'})</dt><dd>{inr(s.itemsMrp)}</dd></div>
        <div className="flex justify-between"><dt>Discount</dt><dd className="text-green-700">− {inr(s.productDiscount)}</dd></div>
        {s.couponDiscount > 0 && <div className="flex justify-between"><dt>Coupon ({s.coupon.code})</dt><dd className="text-green-700">− {inr(s.couponDiscount)}</dd></div>}
        <div className="flex justify-between"><dt>Delivery charges</dt>
          <dd>{s.deliveryFee ? inr(s.deliveryFee) : <><span className="mr-1 text-slate-400 line-through">₹40</span><span className="text-green-700">Free</span></>}</dd></div>
        <div className="flex justify-between border-t border-dashed pt-3 text-base font-semibold"><dt>Total amount</dt><dd>{inr(s.total)}</dd></div>
      </dl>
      {s.totalSavings > 0 && <p className="border-t px-5 py-3 text-sm font-semibold text-green-700">You will save {inr(s.totalSavings)} on this order</p>}
      {children}
    </div>
  );
}
