const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

async function fetchUserCart(clientOrDb, userId) {
  const result = await clientOrDb.query(
    `SELECT
       ci.id AS cart_item_id,
       ci.product_id,
       ci.quantity,
       p.sku,
       p.oem_number,
       p.name,
       p.brand,
       p.category,
       p.price::float AS price,
       p.mrp::float AS mrp,
       p.stock,
       p.image_url
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1
     ORDER BY ci.id ASC`,
    [userId]
  );
  return result.rows;
}

// GET /api/cart
router.get('/', async (req, res, next) => {
  try {
    const items = await fetchUserCart(db, req.user.id);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// POST /api/cart - Add item or increment quantity
router.post('/', async (req, res, next) => {
  try {
    const productId = Number(req.body.productId);
    const quantity = Number(req.body.quantity || 1);

    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ error: 'Valid productId and positive quantity are required.' });
    }

    const prodRes = await db.query('SELECT id, name, stock FROM products WHERE id = $1', [productId]);
    if (prodRes.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const product = prodRes.rows[0];
    if (product.stock <= 0) {
      return res.status(409).json({ error: `${product.name} is currently out of stock.` });
    }

    const existingRes = await db.query(
      'SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );
    const currentQty = existingRes.rowCount > 0 ? existingRes.rows[0].quantity : 0;
    const desiredQty = currentQty + quantity;

    if (desiredQty > product.stock) {
      return res.status(409).json({
        error: `Only ${product.stock} unit(s) of ${product.name} available in stock.`,
        availableStock: product.stock,
      });
    }

    await db.query(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id)
       DO UPDATE SET quantity = $3, updated_at = CURRENT_TIMESTAMP`,
      [req.user.id, productId, desiredQty]
    );

    const items = await fetchUserCart(db, req.user.id);
    res.status(201).json({ items });
  } catch (err) {
    next(err);
  }
});

// POST /api/cart/merge - Merge guest localStorage cart on login while respecting live stock
router.post('/merge', async (req, res, next) => {
  const client = await db.getClient();
  try {
    const guestItems = Array.isArray(req.body.items) ? req.body.items : [];
    const adjustments = [];

    await client.query('BEGIN');

    for (const rawItem of guestItems) {
      const productId = Number(rawItem.productId || rawItem.id);
      const guestQty = Number(rawItem.quantity || 0);
      if (!Number.isInteger(productId) || !Number.isInteger(guestQty) || guestQty <= 0) {
        continue;
      }

      const prodRes = await client.query(
        'SELECT id, name, stock FROM products WHERE id = $1',
        [productId]
      );
      if (prodRes.rowCount === 0) continue;

      const product = prodRes.rows[0];
      if (product.stock <= 0) {
        adjustments.push(`${product.name} is out of stock and was skipped.`);
        continue;
      }

      const existingRes = await client.query(
        'SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
        [req.user.id, productId]
      );
      const existingQty = existingRes.rowCount > 0 ? existingRes.rows[0].quantity : 0;
      const combined = existingQty + guestQty;
      const finalQty = Math.min(combined, product.stock);

      if (combined > product.stock) {
        adjustments.push(
          `${product.name} quantity capped at available stock (${product.stock}).`
        );
      }

      await client.query(
        `INSERT INTO cart_items (user_id, product_id, quantity)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, product_id)
         DO UPDATE SET quantity = $3, updated_at = CURRENT_TIMESTAMP`,
        [req.user.id, productId, finalQty]
      );
    }

    await client.query('COMMIT');
    const items = await fetchUserCart(db, req.user.id);
    res.json({ items, adjustments });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// PUT /api/cart/:productId - Set exact quantity
router.put('/:productId', async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(productId) || !Number.isInteger(quantity)) {
      return res.status(400).json({ error: 'Valid productId and integer quantity are required.' });
    }

    if (quantity <= 0) {
      await db.query(
        'DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2',
        [req.user.id, productId]
      );
      const items = await fetchUserCart(db, req.user.id);
      return res.json({ items });
    }

    const prodRes = await db.query('SELECT id, name, stock FROM products WHERE id = $1', [productId]);
    if (prodRes.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const product = prodRes.rows[0];
    if (quantity > product.stock) {
      return res.status(409).json({
        error: `Only ${product.stock} unit(s) of ${product.name} available in stock.`,
        availableStock: product.stock,
      });
    }

    await db.query(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id)
       DO UPDATE SET quantity = $3, updated_at = CURRENT_TIMESTAMP`,
      [req.user.id, productId, quantity]
    );

    const items = await fetchUserCart(db, req.user.id);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cart/:productId
router.delete('/:productId', async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    await db.query(
      'DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.id, productId]
    );
    const items = await fetchUserCart(db, req.user.id);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cart
router.delete('/', async (req, res, next) => {
  try {
    await db.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);
    res.json({ items: [] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
