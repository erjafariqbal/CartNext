import express from 'express';
import { db } from '../db.js';
import { authenticateToken, generateId } from '../utils.js';

const router = express.Router();

// Get wishlist
router.get('/', authenticateToken, (req, res) => {
  try {
    const items = db.prepare(`
      SELECT w.id, w.added_at, p.*
      FROM wishlist w
      JOIN products p ON w.product_id = p.id
      WHERE w.user_id = ?
      ORDER BY w.added_at DESC
    `).all(req.userId);

    res.json({
      items: items.map(item => ({
        wishlistId: item.id,
        ...item,
        specifications: item.specifications ? JSON.parse(item.specifications) : {}
      })),
      count: items.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add to wishlist
router.post('/add', authenticateToken, async (req, res) => {
  try {
    const { productId } = req.body;

    if (!productId) {
      return res.status(400).json({ error: 'Product ID required' });
    }

    // Check if product exists
    const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if already in wishlist
    const existing = db.prepare(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?'
    ).get(req.userId, productId);

    if (existing) {
      return res.status(400).json({ error: 'Already in wishlist' });
    }

    const id = generateId();
    db.prepare(
      'INSERT INTO wishlist (id, user_id, product_id) VALUES (?, ?, ?)'
    ).run(id, req.userId, productId);

    res.json({ success: true, message: 'Added to wishlist' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from wishlist
router.delete('/:productId', authenticateToken, (req, res) => {
  try {
    const item = db.prepare(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?'
    ).get(req.userId, req.params.productId);

    if (!item) {
      return res.status(404).json({ error: 'Item not in wishlist' });
    }

    db.prepare(
      'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?'
    ).run(req.userId, req.params.productId);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check if product in wishlist
router.get('/check/:productId', authenticateToken, (req, res) => {
  try {
    const item = db.prepare(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?'
    ).get(req.userId, req.params.productId);

    res.json({ inWishlist: !!item });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
