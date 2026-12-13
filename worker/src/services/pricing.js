// Server-side pricing: the browser never decides prices, stock or discounts.
import { HttpError } from '../http.js';
import { all, first } from '../db.js';

export async function getCartLines(db, userId) {
  const rows = await all(db, `
    SELECT c.product_id, c.quantity, c.saved_for_later, p.name, p.brand, p.price, p.mrp, p.stock, p.image, p.category_id, p.assured
    FROM cart_items c JOIN products p ON p.id = c.product_id
    WHERE c.user_id = ? ORDER BY c.added_at DESC`, userId);
  return rows.map((r) => ({ ...r, saved_for_later: Boolean(r.saved_for_later), assured: Boolean(r.assured) }));
}

// Validate a coupon against the given lines. Returns { coupon, discount } or throws HttpError(400).
export async function evaluateCoupon(db, code, userId, lines) {
  const coupon = await first(db, 'SELECT * FROM coupons WHERE code = ? AND active = 1', code.toUpperCase());
  if (!coupon) throw new HttpError(400, 'This coupon code is not valid');
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) throw new HttpError(400, 'This coupon has expired');
  if (coupon.first_order_only) {
    const paid = await first(db, `SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND status NOT IN ('PAYMENT_FAILED','CANCELLED','PENDING_PAYMENT')`, userId);
    if (paid.n > 0) throw new HttpError(400, 'This coupon is only for your first order');
  }
  const used = await first(db, `SELECT COUNT(*) AS n FROM orders WHERE user_id = ? AND coupon_code = ? AND status NOT IN ('PAYMENT_FAILED','CANCELLED')`, userId, coupon.code);
  if (used.n > 0) throw new HttpError(400, 'You have already used this coupon');

  const cats = coupon.categories ? JSON.parse(coupon.categories) : null;
  const eligible = cats ? lines.filter((l) => cats.includes(l.category_id)) : lines;
  const eligibleTotal = eligible.reduce((s, l) => s + l.price * l.quantity, 0);
  if (cats && eligibleTotal === 0) throw new HttpError(400, 'No items in your cart are eligible for this coupon');
  if (eligibleTotal < coupon.min_order) {
    throw new HttpError(400, `Add items worth ₹${(coupon.min_order - eligibleTotal).toLocaleString('en-IN')} more to use this coupon`);
  }

  let discount = coupon.type === 'percent' ? Math.floor((eligibleTotal * coupon.value) / 100) : coupon.value;
  if (coupon.max_discount) discount = Math.min(discount, coupon.max_discount);
  discount = Math.min(discount, eligibleTotal - 1); // never make an order free
  return { coupon, discount };
}

// Build a price summary for the active (not saved-for-later) cart lines.
export async function priceSummary(db, shop, userId, couponCode) {
  const allLines = await getCartLines(db, userId);
  const lines = allLines.filter((l) => !l.saved_for_later);
  const itemsMrp = lines.reduce((s, l) => s + l.mrp * l.quantity, 0);
  const itemsPrice = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const deliveryFee = itemsPrice === 0 || itemsPrice >= shop.freeDeliveryAbove ? 0 : shop.deliveryFee;

  let coupon = null;
  let couponDiscount = 0;
  let couponError = null;
  if (couponCode && lines.length) {
    try {
      const r = await evaluateCoupon(db, couponCode, userId, lines);
      coupon = { code: r.coupon.code, description: r.coupon.description };
      couponDiscount = r.discount;
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      couponError = e.message;
    }
  }

  return {
    lines,
    saved: allLines.filter((l) => l.saved_for_later),
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
    itemsMrp,
    productDiscount: itemsMrp - itemsPrice,
    itemsPrice,
    coupon,
    couponDiscount,
    couponError,
    deliveryFee,
    total: itemsPrice - couponDiscount + deliveryFee,
    totalSavings: itemsMrp - itemsPrice + couponDiscount,
    freeDeliveryAbove: shop.freeDeliveryAbove,
  };
}
