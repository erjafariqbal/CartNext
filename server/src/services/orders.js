import crypto from 'node:crypto';
import { db, tx } from '../database.js';
import { config } from '../config.js';
import { HttpError } from '../middleware.js';
import { priceSummary } from './pricing.js';
import { createCashfreeOrder, fetchCashfreeOrder, fetchCashfreePayments } from './cashfree.js';

// Order statuses
export const S = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  CONFIRMED: 'CONFIRMED',
  SHIPPED: 'SHIPPED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

const newOrderId = () => 'ORD' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(4).toString('hex').toUpperCase();

const q = {
  address: db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?'),
  takeStock: db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'),
  giveStock: db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?'),
  insertOrder: db.prepare(`INSERT INTO orders (id, user_id, status, payment_method, payment_status, items_mrp, items_price,
    coupon_code, coupon_discount, delivery_fee, total, address) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`),
  insertItem: db.prepare('INSERT INTO order_items (order_id, product_id, name, image, brand, price, mrp, quantity) VALUES (?,?,?,?,?,?,?,?)'),
  event: db.prepare('INSERT INTO order_events (order_id, status, note) VALUES (?, ?, ?)'),
  clearOrdered: db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND saved_for_later = 0'),
  get: db.prepare('SELECT * FROM orders WHERE id = ?'),
  getForUser: db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?'),
  items: db.prepare('SELECT * FROM order_items WHERE order_id = ?'),
  events: db.prepare('SELECT status, note, created_at FROM order_events WHERE order_id = ? ORDER BY id'),
  setStatus: db.prepare(`UPDATE orders SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?`),
  setCf: db.prepare(`UPDATE orders SET cf_order_id = ?, payment_session_id = ?, updated_at = datetime('now') WHERE id = ?`),
  setPaid: db.prepare(`UPDATE orders SET status = ?, payment_status = 'PAID', cf_payment_id = ?, updated_at = datetime('now') WHERE id = ?`),
  markReleased: db.prepare('UPDATE orders SET stock_released = 1 WHERE id = ? AND stock_released = 0'),
  userPending: db.prepare(`SELECT id FROM orders WHERE user_id = ? AND status = 'PENDING_PAYMENT'`),
  stalePending: db.prepare(`SELECT id FROM orders WHERE status = 'PENDING_PAYMENT' AND created_at < datetime('now', ?)`),
};

export function orderView(order) {
  if (!order) return null;
  const { payment_session_id, stock_released, ...rest } = order;
  return {
    ...rest,
    address: JSON.parse(order.address),
    items: q.items.all(order.id),
    events: q.events.all(order.id),
    can_cancel: [S.CONFIRMED, S.PENDING_PAYMENT].includes(order.status),
  };
}

export function getOrderForUser(orderId, userId) {
  const o = q.getForUser.get(orderId, userId);
  if (!o) throw new HttpError(404, 'Order not found');
  return o;
}

// Put reserved stock back exactly once (guarded by stock_released).
function releaseStock(orderId) {
  if (q.markReleased.run(orderId).changes === 0) return;
  for (const it of q.items.all(orderId)) q.giveStock.run(it.quantity, it.product_id);
}

export async function placeOrder(user, { addressId, paymentMethod, couponCode }) {
  const address = q.address.get(addressId, user.id);
  if (!address) throw new HttpError(400, 'Please choose a delivery address');
  if (paymentMethod === 'CASHFREE' && !config.cashfree.enabled) {
    throw new HttpError(400, 'Online payment is not set up yet. Choose Cash on Delivery, or add Cashfree sandbox keys.');
  }

  // An unfinished online payment holds stock. Settle earlier attempts before starting a new one.
  for (const { id } of q.userPending.all(user.id)) {
    const o = await syncPayment(id).catch(() => null);
    if (o?.status === S.PENDING_PAYMENT) failOrder(id, 'Payment not completed. Replaced by a new checkout');
  }

  const orderId = newOrderId();
  const summary = tx(() => {
    const s = priceSummary(user.id, couponCode);
    if (!s.lines.length) throw new HttpError(400, 'Your cart is empty');
    if (couponCode && s.couponError) throw new HttpError(400, s.couponError);
    for (const l of s.lines) {
      if (l.quantity > config.shop.maxQtyPerItem) throw new HttpError(400, `You can buy at most ${config.shop.maxQtyPerItem} of ${l.name}`);
      // Atomic check-and-decrement prevents overselling, even with two tabs racing.
      if (q.takeStock.run(l.quantity, l.product_id, l.quantity).changes === 0) {
        throw new HttpError(409, l.stock === 0 ? `${l.name} is out of stock` : `Only ${l.stock} left of ${l.name}. Please update your cart.`);
      }
    }
    const isCod = paymentMethod === 'COD';
    q.insertOrder.run(orderId, user.id, isCod ? S.CONFIRMED : S.PENDING_PAYMENT, paymentMethod, isCod ? 'COD' : 'PENDING',
      s.itemsMrp, s.itemsPrice, s.coupon?.code || null, s.couponDiscount, s.deliveryFee, s.total, JSON.stringify(address));
    for (const l of s.lines) q.insertItem.run(orderId, l.product_id, l.name, l.image, l.brand, l.price, l.mrp, l.quantity);
    q.event.run(orderId, isCod ? S.CONFIRMED : S.PENDING_PAYMENT, isCod ? 'Order placed with Cash on Delivery' : 'Waiting for payment');
    if (isCod) for (const l of s.lines) q.clearOrdered.run(user.id, l.product_id);
    return s;
  });

  if (paymentMethod === 'COD') return { orderId, total: summary.total, status: S.CONFIRMED };

  try {
    const cfOrder = await createCashfreeOrder({ orderId, amount: summary.total, user, phone: address.phone });
    q.setCf.run(cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : null, cfOrder.payment_session_id, orderId);
    return { orderId, total: summary.total, status: S.PENDING_PAYMENT, paymentSessionId: cfOrder.payment_session_id, cashfreeMode: 'sandbox' };
  } catch (err) {
    tx(() => {
      q.setStatus.run(S.PAYMENT_FAILED, 'FAILED', orderId);
      q.event.run(orderId, S.PAYMENT_FAILED, 'Could not start payment');
      releaseStock(orderId);
    });
    throw err;
  }
}

// Ask Cashfree (server to server) what happened. Never trust the browser's word for it.
export async function syncPayment(orderId) {
  const order = q.get.get(orderId);
  if (!order || order.payment_method !== 'CASHFREE') return order;
  if (order.status !== S.PENDING_PAYMENT) return order; // already final

  const cfOrder = await fetchCashfreeOrder(orderId);
  if (cfOrder.order_status === 'PAID') {
    // Defence in depth: amount and currency must match what we charged.
    if (Number(cfOrder.order_amount) !== order.total || cfOrder.order_currency !== 'INR') {
      console.error(`[payments] amount mismatch for ${orderId}: expected ${order.total}, got ${cfOrder.order_amount} ${cfOrder.order_currency}`);
      tx(() => q.event.run(orderId, 'REVIEW', 'Payment amount mismatch. Needs manual review'));
      return q.get.get(orderId);
    }
    let paymentId = null;
    try {
      const payments = await fetchCashfreePayments(orderId);
      paymentId = payments.find((p) => p.payment_status === 'SUCCESS')?.cf_payment_id ?? null;
    } catch { /* order status alone is authoritative */ }
    tx(() => {
      const fresh = q.get.get(orderId);
      if (fresh.status !== S.PENDING_PAYMENT) return;
      q.setPaid.run(S.CONFIRMED, paymentId ? String(paymentId) : null, orderId);
      q.event.run(orderId, S.CONFIRMED, 'Payment received via Cashfree (sandbox)');
      for (const it of q.items.all(orderId)) q.clearOrdered.run(order.user_id, it.product_id);
    });
  } else if (['EXPIRED', 'TERMINATED'].includes(cfOrder.order_status)) {
    failOrder(orderId, 'Payment window expired');
  } else {
    // ACTIVE: check if the latest attempt failed so the shopper gets a clear answer.
    try {
      const payments = await fetchCashfreePayments(orderId);
      const latest = payments.sort((a, b) => new Date(b.payment_time) - new Date(a.payment_time))[0];
      if (latest && ['FAILED', 'USER_DROPPED', 'CANCELLED', 'VOID'].includes(latest.payment_status)) {
        failOrder(orderId, latest.payment_message ? `Payment failed: ${latest.payment_message}`.slice(0, 200) : 'Payment failed');
      }
    } catch { /* leave as pending */ }
  }
  return q.get.get(orderId);
}

function failOrder(orderId, note) {
  tx(() => {
    const fresh = q.get.get(orderId);
    if (fresh.status !== S.PENDING_PAYMENT) return;
    q.setStatus.run(S.PAYMENT_FAILED, 'FAILED', orderId);
    q.event.run(orderId, S.PAYMENT_FAILED, note);
    releaseStock(orderId);
  });
}

export function cancelOrder(orderId, userId) {
  const order = getOrderForUser(orderId, userId);
  if (![S.CONFIRMED, S.PENDING_PAYMENT].includes(order.status)) throw new HttpError(400, 'This order can no longer be cancelled');
  tx(() => {
    const paid = order.payment_status === 'PAID';
    q.setStatus.run(S.CANCELLED, paid ? 'REFUND_PENDING' : order.payment_status === 'COD' ? 'COD' : 'FAILED', orderId);
    q.event.run(orderId, S.CANCELLED, paid ? 'Cancelled by you. Refund to be processed (not automated in this test store)' : 'Cancelled by you');
    releaseStock(orderId);
  });
  return q.get.get(orderId);
}

// Every few minutes, settle orders whose payment window has passed.
export function startPendingSweeper() {
  const run = async () => {
    const stale = q.stalePending.all(`-${config.shop.paymentWindowMinutes + 5} minutes`);
    for (const { id } of stale) {
      try {
        const o = config.cashfree.enabled ? await syncPayment(id) : null;
        if (!o || o.status === S.PENDING_PAYMENT) failOrder(id, 'Payment not completed in time');
      } catch (e) {
        console.error('[sweeper]', id, e.message);
      }
    }
  };
  setInterval(run, 5 * 60 * 1000).unref();
  run();
}
