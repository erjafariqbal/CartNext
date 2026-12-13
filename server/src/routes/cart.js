import express from 'express';
import { db } from '../db.js';
import { authenticateToken, generateId } from '../utils.js';

const router = express.Router();

// Get cart
router.get('/', authenticateToken, (req, res) => {
  try {
    const cartItems = db.prepare(`
      SELECT c.*, p.name, p.price, p.image_url, p.stock
      FROM cart_items c
      JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ?
      ORDER BY c.added_at DESC
    `).all(req.userId);

    const total = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    res.json({
      items: cartItems,
      total,
      itemCount: cartItems.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to cart
router.post('/add', authenticateToken, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;

    if (!productId || quantity < 1) {
      return res.status(400).json({ error: 'Invalid product or quantity' });
    }

    // Check if product exists
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if already in cart
    const existing = db.prepare(
      'SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?'
    ).get(req.userId, productId);

    if (existing) {
      db.prepare(
        'UPDATE cart_items SET quantity = quantity + ? WHERE user_id = ? AND product_id = ?'
      ).run(quantity, req.userId, productId);
    } else {
      const id = generateId();
      db.prepare(
        'INSERT INTO cart_items (id, user_id, product_id, quantity) VALUES (?, ?, ?, ?)'
      ).run(id, req.userId, productId, quantity);
    }

    res.json({ success: true, message: 'Added to cart' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update cart item
router.put('/:itemId', authenticateToken, (req, res) => {
  try {
    const { quantity } = req.body;

    if (quantity < 1) {
      return res.status(400).json({ error: 'Invalid quantity' });
    }

    const item = db.prepare('SELECT * FROM cart_items WHERE id = ? AND user_id = ?')
      .get(req.params.itemId, req.userId);

    if (!item) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?')
      .run(quantity, req.params.itemId);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from cart
router.delete('/:itemId', authenticateToken, (req, res) => {
  try {
    const item = db.prepare('SELECT * FROM cart_items WHERE id = ? AND user_id = ?')
      .get(req.params.itemId, req.userId);

    if (!item) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    db.prepare('DELETE FROM cart_items WHERE id = ?').run(req.params.itemId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Clear cart
router.delete('/', authenticateToken, (req, res) => {
  try {
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.userId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
