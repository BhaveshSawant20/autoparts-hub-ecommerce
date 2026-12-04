const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const PRODUCT_BASE_SELECT = `
  SELECT
    p.id, p.sku, p.oem_number, p.name, p.brand, p.category,
    p.description, p.price::float AS price, p.mrp::float AS mrp,
    p.stock, p.image_url, p.specs, p.warranty, p.is_featured,
    p.created_at, p.updated_at,
    COALESCE(ROUND(AVG(r.rating)::numeric, 1), 0)::float AS avg_rating,
    COUNT(DISTINCT r.id)::int AS review_count,
    COALESCE(
      json_agg(
        DISTINCT jsonb_build_object(
          'id', pf.id,
          'make', pf.make,
          'model', pf.model,
          'year_from', pf.year_from,
          'year_to', pf.year_to
        )
      ) FILTER (WHERE pf.id IS NOT NULL),
      '[]'::json
    ) AS fitments
  FROM products p
  LEFT JOIN reviews r ON r.product_id = p.id
  LEFT JOIN product_fitments pf ON pf.product_id = p.id
`;

// GET /api/products/filters - Vehicle makes, models, years & categories
router.get('/filters', async (_req, res, next) => {
  try {
    const categoriesRes = await db.query(
      'SELECT category, COUNT(*)::int AS count FROM products GROUP BY category ORDER BY category'
    );
    const fitmentsRes = await db.query(
      'SELECT DISTINCT make, model, MIN(year_from) AS min_year, MAX(year_to) AS max_year FROM product_fitments GROUP BY make, model ORDER BY make, model'
    );

    const makeMap = {};
    let globalMinYear = 2010;
    let globalMaxYear = 2026;

    for (const row of fitmentsRes.rows) {
      if (!makeMap[row.make]) {
        makeMap[row.make] = [];
      }
      makeMap[row.make].push(row.model);
      if (row.min_year < globalMinYear) globalMinYear = row.min_year;
      if (row.max_year > globalMaxYear) globalMaxYear = row.max_year;
    }

    const years = [];
    for (let y = globalMaxYear; y >= globalMinYear; y -= 1) {
      years.push(y);
    }

    res.json({
      categories: categoriesRes.rows,
      makes: Object.keys(makeMap),
      modelsByMake: makeMap,
      years,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products - Catalog & Vehicle Fitment Search
router.get('/', async (req, res, next) => {
  try {
    const { category, make, model, year, search, featured, sort } = req.query;
    const conditions = [];
    const params = [];

    if (category && category !== 'All') {
      params.push(category);
      conditions.push(`p.category = $${params.length}`);
    }

    if (featured === 'true') {
      conditions.push('p.is_featured = true');
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      const idx = params.length;
      conditions.push(
        `(p.name ILIKE $${idx} OR p.sku ILIKE $${idx} OR COALESCE(p.oem_number, '') ILIKE $${idx} OR p.brand ILIKE $${idx} OR p.description ILIKE $${idx})`
      );
    }

    if (make || model || year) {
      const fitmentConds = ['f.product_id = p.id'];
      if (make) {
        params.push(make);
        fitmentConds.push(`LOWER(f.make) = LOWER($${params.length})`);
      }
      if (model) {
        params.push(model);
        fitmentConds.push(`(LOWER(f.model) = LOWER($${params.length}) OR f.model ILIKE 'Universal%')`);
      }
      if (year) {
        const yearNum = Number(year);
        if (!Number.isNaN(yearNum)) {
          params.push(yearNum);
          fitmentConds.push(`f.year_from <= $${params.length} AND f.year_to >= $${params.length}`);
        }
      }
      conditions.push(`EXISTS (SELECT 1 FROM product_fitments f WHERE ${fitmentConds.join(' AND ')})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'ORDER BY p.is_featured DESC, p.created_at DESC';
    if (sort === 'price_asc') orderBy = 'ORDER BY p.price ASC';
    else if (sort === 'price_desc') orderBy = 'ORDER BY p.price DESC';
    else if (sort === 'rating') orderBy = 'ORDER BY avg_rating DESC, review_count DESC';
    else if (sort === 'name') orderBy = 'ORDER BY p.name ASC';

    const sql = `
      ${PRODUCT_BASE_SELECT}
      ${whereClause}
      GROUP BY p.id
      ${orderBy}
    `;

    const result = await db.query(sql, params);
    res.json({ products: result.rows, total: result.rowCount });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id/related - Related & Alternate Parts
router.get('/:id/related', async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const prodRes = await db.query('SELECT id, category FROM products WHERE id = $1', [productId]);
    if (prodRes.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const { category } = prodRes.rows[0];
    const relatedSql = `
      ${PRODUCT_BASE_SELECT}
      WHERE p.id <> $1
        AND (
          p.category = $2
          OR EXISTS (
            SELECT 1 FROM product_fitments pf_target
            JOIN product_fitments pf_other ON pf_target.make = pf_other.make
            WHERE pf_target.product_id = $1 AND pf_other.product_id = p.id
          )
        )
      GROUP BY p.id
      ORDER BY (p.category = $2) DESC, p.is_featured DESC, RANDOM()
      LIMIT 4
    `;

    const related = await db.query(relatedSql, [productId, category]);
    res.json({ related: related.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id - Product Detail + Reviews + Fitments
router.get('/:id', async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const productSql = `
      ${PRODUCT_BASE_SELECT}
      WHERE p.id = $1
      GROUP BY p.id
    `;
    const prodRes = await db.query(productSql, [productId]);
    if (prodRes.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const reviewsRes = await db.query(
      `SELECT r.id, r.rating, r.title, r.comment, r.verified_purchase, r.created_at,
              u.id AS user_id, u.name AS user_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = $1
       ORDER BY r.created_at DESC`,
      [productId]
    );

    res.json({
      product: prodRes.rows[0],
      reviews: reviewsRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/:id/reviews - Submit or update review (logged-in users)
router.post('/:id/reviews', authenticateToken, async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    const { rating, title, comment } = req.body;

    if (!Number.isInteger(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }
    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ error: 'Review comment is required.' });
    }

    const prodCheck = await db.query('SELECT id FROM products WHERE id = $1', [productId]);
    if (prodCheck.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    // Check if user has purchased this item for verified_purchase badge
    const purchaseCheck = await db.query(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = $1 AND oi.product_id = $2
       LIMIT 1`,
      [req.user.id, productId]
    );
    const verifiedPurchase = purchaseCheck.rowCount > 0;

    const upsertRes = await db.query(
      `INSERT INTO reviews (product_id, user_id, rating, title, comment, verified_purchase)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (product_id, user_id)
       DO UPDATE SET
         rating = EXCLUDED.rating,
         title = EXCLUDED.title,
         comment = EXCLUDED.comment,
         verified_purchase = reviews.verified_purchase OR EXCLUDED.verified_purchase,
         created_at = CURRENT_TIMESTAMP
       RETURNING id, rating, title, comment, verified_purchase, created_at`,
      [
        productId,
        req.user.id,
        numericRating,
        title ? String(title).trim() : null,
        String(comment).trim(),
        verifiedPurchase,
      ]
    );

    res.status(201).json({
      review: {
        ...upsertRes.rows[0],
        user_id: req.user.id,
        user_name: req.user.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
