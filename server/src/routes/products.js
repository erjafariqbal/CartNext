import express from 'express';
import { db } from '../db.js';

const router = express.Router();

// Get all categories
router.get('/categories', (req, res) => {
  try {
    const categories = db.prepare('SELECT * FROM categories').all();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get products with filtering
router.get('/', (req, res) => {
  try {
    const { category, search, minPrice, maxPrice, sort, page = 1, limit = 20 } = req.query;
    let query = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    if (search) {
      query += ' AND (name LIKE ? OR description LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm);
    }

    if (minPrice) {
      query += ' AND price >= ?';
      params.push(parseFloat(minPrice));
    }

    if (maxPrice) {
      query += ' AND price <= ?';
      params.push(parseFloat(maxPrice));
    }

    // Sorting
    if (sort === 'price_asc') query += ' ORDER BY price ASC';
    else if (sort === 'price_desc') query += ' ORDER BY price DESC';
    else if (sort === 'rating') query += ' ORDER BY rating DESC';
    else if (sort === 'newest') query += ' ORDER BY created_at DESC';
    else query += ' ORDER BY rating DESC, reviews DESC';

    // Pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const products = db.prepare(query).all(...params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM products WHERE 1=1';
    const countParams = [];
    if (category) {
      countQuery += ' AND category = ?';
      countParams.push(category);
    }
    if (search) {
      countQuery += ' AND (name LIKE ? OR description LIKE ?)';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm);
    }
    if (minPrice) {
      countQuery += ' AND price >= ?';
      countParams.push(parseFloat(minPrice));
    }
    if (maxPrice) {
      countQuery += ' AND price <= ?';
      countParams.push(parseFloat(maxPrice));
    }

    const { count } = db.prepare(countQuery).get(...countParams);

    res.json({
      products: products.map(p => ({
        ...p,
        specifications: p.specifications ? JSON.parse(p.specifications) : {}
      })),
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / parseInt(limit))
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single product
router.get('/:id', (req, res) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Get reviews
    const reviews = db.prepare(`
      SELECT r.*, u.name as user_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC
    `).all(req.params.id);

    res.json({
      ...product,
      specifications: product.specifications ? JSON.parse(product.specifications) : {},
      reviews
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add review
router.post('/:id/review', (req, res) => {
  try {
    const { userId, rating, comment } = req.body;
    const { id } = req.params;

    if (!userId || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Invalid review data' });
    }

    const { v4: uuidv4 } = await import('uuid');
    const reviewId = uuidv4();

    db.prepare(`
      INSERT INTO reviews (id, product_id, user_id, rating, comment)
      VALUES (?, ?, ?, ?, ?)
    `).run(reviewId, id, userId, rating, comment);

    // Update product rating
    const avgRating = db.prepare('SELECT AVG(rating) as avg FROM reviews WHERE product_id = ?').get(id);
    const reviewCount = db.prepare('SELECT COUNT(*) as count FROM reviews WHERE product_id = ?').get(id);

    db.prepare('UPDATE products SET rating = ?, reviews = ? WHERE id = ?')
      .run(avgRating.avg, reviewCount.count, id);

    res.json({ success: true, reviewId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
