import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-10 bg-slate-900 text-slate-300">
      <div className="h-1 bg-brand-bright" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-4">
        <div>
          <p className="text-lg font-extrabold text-white">Cart<span className="text-coral-400">Nest</span></p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">A demo marketplace for local testing. Products, brands and reviews are fictional. No real orders, deliveries or payments.</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Shop</p>
          <ul className="space-y-1.5">
            <li><Link to="/products?category=mobiles" className="hover:text-white">Mobiles</Link></li>
            <li><Link to="/products?category=fashion" className="hover:text-white">Fashion</Link></li>
            <li><Link to="/products?sort=discount" className="hover:text-white">Top deals</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Your account</p>
          <ul className="space-y-1.5">
            <li><Link to="/orders" className="hover:text-white">Orders</Link></li>
            <li><Link to="/wishlist" className="hover:text-white">Wishlist</Link></li>
            <li><Link to="/account?tab=coupons" className="hover:text-white">Coupons</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Payments</p>
          <p className="text-xs text-slate-400">Online payments run in Cashfree <b>sandbox</b> mode. Use Cashfree test cards or UPI test IDs only.</p>
        </div>
      </div>
      <p className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">Product photos from Unsplash (Unsplash License). See IMAGE_CREDITS.md.</p>
    </footer>
  );
}
