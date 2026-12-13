import express from 'express';
import Stripe from 'stripe';
import { db } from '../db.js';
import { authenticateToken } from '../utils.js';

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_demo_key');

// Create payment intent
router.post('/create-intent', authenticateToken, async (req, res) => {
  try {
    const { orderId, amount } = req.body;

    if (!orderId || !amount) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Verify order belongs to user
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(orderId, req.userId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // For testing, return mock response if no Stripe key
    if (!process.env.STRIPE_SECRET_KEY) {
      return res.json({
        clientSecret: 'pi_test_' + Math.random().toString(36).substr(2, 9),
        orderId
      });
    }

    // Create payment intent with Stripe
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: 'usd',
      metadata: {
        orderId,
        userId: req.userId
      }
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      orderId
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Confirm payment
router.post('/confirm', authenticateToken, async (req, res) => {
  try {
    const { orderId, paymentIntentId } = req.body;

    if (!orderId) {
      return res.status(400).json({ error: 'Order ID required' });
    }

    // Verify order
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(orderId, req.userId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Update order status
    db.prepare(`
      UPDATE orders SET status = 'confirmed', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(orderId);

    res.json({
      success: true,
      message: 'Payment confirmed',
      orderId
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment status
router.get('/:orderId', authenticateToken, (req, res) => {
  try {
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(req.params.orderId, req.userId);

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({
      orderId: order.id,
      status: order.status,
      totalAmount: order.total_amount
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
