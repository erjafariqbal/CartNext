// Orders, stock reservation and payment status. D1 has no interactive transactions, so every
// multi-step change is one db.batch([...]) (atomic: all statements succeed or none do), and each
// statement carries its own guard (WHERE status IN ...) so repeats and races are harmless.
import { HttpError } from '../http.js';
import { all, first, run, stmt } from '../db.js';
import { priceSummary } from './pricing.js';
import { getProvider } from '../payments/index.js';

export const S = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  CONFIRMED: 'CONFIRMED',
  SHIPPED: 'SHIPPED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};
const CANCELLABLE = [S.CONFIRMED, S.PENDING_PAYMENT];

const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
const newOrderId = () => 'ORD' + Date.now().toString(36).toUpperCase() + hex(4);
const inList = (statuses) => statuses.map((s) => `'${s}'`).join(','); // constants only, never user input

const getOrder = (db, id) => first(db, 'SELECT * FROM orders WHERE id = ?', id);

function shape(order, items, events) {
  const { payment_session_id, stock_released, ...rest } = order; // eslint-disable-line no-unused-vars
  return { ...rest, address: JSON.parse(order.address), items, events, can_cancel: CANCELLABLE.includes(order.status) };
}

export async function orderView(db, order) {
  if (!order) return null;
  const [items, events] = await Promise.all([
    all(db, 'SELECT * FROM order_items WHERE order_id = ?', order.id),
    all(db, 'SELECT status, note, created_at FROM order_events WHERE order_id = ? ORDER BY id', order.id),
  ]);
  return shape(order, items, events);
}

export async function listOrders(db, userId) {
  const orders = await all(db, 'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100', userId);
  if (!orders.length) return [];
  const sub = 'SELECT id FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100';
  const [items, events] = await Promise.all([
    all(db, `SELECT * FROM order_items WHERE order_id IN (${sub})`, userId),
    all(db, `SELECT order_id, status, note, created_at FROM order_events WHERE order_id IN (${sub}) ORDER BY id`, userId),
  ]);
  const group = (rows) => rows.reduce((m, r) => ((m[r.order_id] ||= []).push(r), m), {});
  const gi = group(items);
  const ge = group(events);
  return orders.map((o) => shape(o, gi[o.id] || [], (ge[o.id] || []).map(({ order_id, ...e }) => e))); // eslint-disable-line no-unused-vars
}

export async function getOrderForUser(db, orderId, userId) {
  const o = await first(db, 'SELECT * FROM orders WHERE id = ? AND user_id = ?', orderId, userId);
  if (!o) throw new HttpError(404, 'Order not found');
  return o;
}

// Move an order from one of `from` to `to`, atomically, optionally returning its stock once.
// Returns true if this call made the change (false if another request got there first).
async function transition(db, orderId, from, { status, paymentStatus, note, release = false, paymentId, clearCartOf }) {
  const guard = `EXISTS (SELECT 1 FROM orders WHERE id = ? AND status IN (${inList(from)}))`;
  const batch = [stmt(db, `INSERT INTO order_events (order_id, status, note) SELECT ?, ?, ? WHERE ${guard}`, orderId, status, note, orderId)];
  if (release) {
    batch.push(stmt(db, `UPDATE products SET stock = stock + (SELECT i.quantity FROM order_items i WHERE i.order_id = ? AND i.product_id = products.id)
      WHERE id IN (SELECT product_id FROM order_items WHERE order_id = ?)
      AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND status IN (${inList(from)}) AND stock_released = 0)`, orderId, orderId, orderId));
    batch.push(stmt(db, `UPDATE orders SET stock_released = 1 WHERE id = ? AND status IN (${inList(from)})`, orderId));
  }
  if (clearCartOf) {
    batch.push(stmt(db, `DELETE FROM cart_items WHERE user_id = ? AND saved_for_later = 0
      AND product_id IN (SELECT product_id FROM order_items WHERE order_id = ?) AND ${guard}`, clearCartOf, orderId, orderId));
  }
  batch.push(stmt(db, `UPDATE orders SET status = ?, payment_status = ?, cf_payment_id = COALESCE(?, cf_payment_id), updated_at = datetime('now')
    WHERE id = ? AND status IN (${inList(from)})`, status, paymentStatus, paymentId ?? null, orderId));
  const results = await db.batch(batch);
  return results.at(-1).meta.changes > 0;
}

const failOrder = (db, orderId, note) =>
  transition(db, orderId, [S.PENDING_PAYMENT], { status: S.PAYMENT_FAILED, paymentStatus: 'FAILED', note, release: true });

export async function placeOrder(db, cfg, user, { addressId, paymentMethod, couponCode }) {
  const provider = getProvider(paymentMethod);
  if (!provider?.isEnabled(cfg)) {
    throw new HttpError(400, paymentMethod === 'CASHFREE'
      ? 'Online payment is not set up yet. Choose Cash on Delivery.'
      : 'This payment method is not available right now.');
  }
  const address = await first(db, 'SELECT * FROM addresses WHERE id = ? AND user_id = ?', addressId, user.id);
  if (!address) throw new HttpError(400, 'Please choose a delivery address');

  // An unfinished online payment holds stock. Settle earlier attempts before starting a new one.
  for (const { id } of await all(db, `SELECT id FROM orders WHERE user_id = ? AND status = 'PENDING_PAYMENT'`, user.id)) {
    const o = await syncPayment(db, cfg, id).catch(() => null);
    if (!o || o.status === S.PENDING_PAYMENT) await failOrder(db, id, 'Payment not completed. Replaced by a new checkout');
  }

  const s = await priceSummary(db, cfg.shop, user.id, couponCode);
  if (!s.lines.length) throw new HttpError(400, 'Your cart is empty');
  if (couponCode && s.couponError) throw new HttpError(400, s.couponError);
  for (const l of s.lines) {
    if (l.quantity > cfg.shop.maxQtyPerItem) throw new HttpError(400, `You can buy at most ${cfg.shop.maxQtyPerItem} of ${l.name}`);
  }

  const orderId = newOrderId();
  const offline = Boolean(provider.offline);
  const status = offline ? S.CONFIRMED : S.PENDING_PAYMENT;
  const batch = [
    // products.stock has CHECK (stock >= 0): if any item is short, the whole batch rolls back. No overselling.
    ...s.lines.map((l) => stmt(db, 'UPDATE products SET stock = stock - ? WHERE id = ?', l.quantity, l.product_id)),
    stmt(db, `INSERT INTO orders (id, user_id, status, payment_method, payment_status, items_mrp, items_price,
      coupon_code, coupon_discount, delivery_fee, total, address) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    orderId, user.id, status, paymentMethod, offline ? paymentMethod : 'PENDING',
    s.itemsMrp, s.itemsPrice, s.coupon?.code || null, s.couponDiscount, s.deliveryFee, s.total, JSON.stringify(address)),
    ...s.lines.map((l) => stmt(db, 'INSERT INTO order_items (order_id, product_id, name, image, brand, price, mrp, quantity) VALUES (?,?,?,?,?,?,?,?)',
      orderId, l.product_id, l.name, l.image, l.brand, l.price, l.mrp, l.quantity)),
    stmt(db, 'INSERT INTO order_events (order_id, status, note) VALUES (?, ?, ?)', orderId, status,
      offline ? 'Order placed with Cash on Delivery' : 'Waiting for payment'),
    ...(offline ? s.lines.map((l) => stmt(db, 'DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND saved_for_later = 0', user.id, l.product_id)) : []),
  ];
  try {
    await db.batch(batch);
  } catch (err) {
    if (!/CHECK constraint/i.test(String(err?.message) + String(err?.cause?.message))) throw err;
    // Find which item ran short to give a clear message.
    for (const l of s.lines) {
      const p = await first(db, 'SELECT stock FROM products WHERE id = ?', l.product_id);
      if (p.stock < l.quantity) {
        throw new HttpError(409, p.stock === 0 ? `${l.name} is out of stock` : `Only ${p.stock} left of ${l.name}. Please update your cart.`);
      }
    }
    throw new HttpError(409, 'Some items just went out of stock. Please review your cart.');
  }

  if (offline) return { orderId, total: s.total, status };

  try {
    const started = await provider.start(cfg, { orderId, amount: s.total, user, phone: address.phone });
    await run(db, `UPDATE orders SET cf_order_id = ?, payment_session_id = ?, updated_at = datetime('now') WHERE id = ?`,
      started.providerOrderId, started.sessionId, orderId);
    return { orderId, total: s.total, status, ...started.client };
  } catch (err) {
    await failOrder(db, orderId, 'Could not start payment');
    throw err;
  }
}

// Bring a pending online order up to date with its payment provider.
export async function syncPayment(db, cfg, orderId) {
  const order = await getOrder(db, orderId);
  if (!order || order.status !== S.PENDING_PAYMENT) return order;
  const provider = getProvider(order.payment_method);
  if (!provider || provider.offline || !provider.isEnabled(cfg)) return order;

  const result = await provider.status(cfg, order);
  if (result.state === 'PAID') {
    await transition(db, orderId, [S.PENDING_PAYMENT], {
      status: S.CONFIRMED, paymentStatus: 'PAID', note: result.note, paymentId: result.paymentId, clearCartOf: order.user_id,
    });
  } else if (result.state === 'FAILED') {
    await failOrder(db, orderId, result.note);
  } else if (result.state === 'REVIEW') {
    await run(db, 'INSERT INTO order_events (order_id, status, note) VALUES (?, ?, ?)', orderId, 'REVIEW', result.note);
  }
  return getOrder(db, orderId);
}

export async function cancelOrder(db, orderId, userId) {
  const order = await getOrderForUser(db, orderId, userId);
  if (!CANCELLABLE.includes(order.status)) throw new HttpError(400, 'This order can no longer be cancelled');
  const paid = order.payment_status === 'PAID';
  const changed = await transition(db, orderId, CANCELLABLE, {
    status: S.CANCELLED,
    paymentStatus: paid ? 'REFUND_PENDING' : order.payment_status === 'COD' ? 'COD' : 'FAILED',
    note: paid ? 'Cancelled by you. Refund to be processed (not automated in this test store)' : 'Cancelled by you',
    release: true,
  });
  if (!changed) throw new HttpError(400, 'This order can no longer be cancelled');
  return getOrder(db, orderId);
}

// Runs from the Cron Trigger (every 5 minutes): settle orders whose payment window has passed.
export async function sweepPendingOrders(db, cfg) {
  const stale = await all(db, `SELECT id FROM orders WHERE status = 'PENDING_PAYMENT' AND created_at < datetime('now', ?)`,
    `-${cfg.shop.paymentWindowMinutes + 5} minutes`);
  for (const { id } of stale) {
    try {
      const o = await syncPayment(db, cfg, id);
      if (!o || o.status === S.PENDING_PAYMENT) await failOrder(db, id, 'Payment not completed in time');
    } catch (e) {
      console.error('[sweeper]', id, e.message);
    }
  }
}
