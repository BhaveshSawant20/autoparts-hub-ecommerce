const express = require('express');
const db = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

const ALLOWED_CATEGORIES = [
  'Brake Pads',
  'Batteries',
  'Tires',
  'Engine Parts',
  'Lights',
  'Electronics',
  'Tools',
];

const ALLOWED_STATUSES = ['Processing', 'Shipped', 'Delivered', 'Cancelled'];

// GET /api/admin/stats - Sales & Inventory Overview
router.get('/stats', async (_req, res, next) => {
  try {
    const [ordersAgg, productsAgg, lowStockList, statusBreakdown] = await Promise.all([
      db.query(
        `SELECT
           COALESCE(SUM(total_amount) FILTER (WHERE status <> 'Cancelled'), 0)::float AS total_revenue,
           COUNT(*)::int AS total_orders
         FROM orders`
      ),
      db.query(
        `SELECT
           COUNT(*)::int AS total_parts,
           COALESCE(SUM(stock), 0)::int AS total_units
         FROM products`
      ),
      db.query(
        `SELECT id, sku, name, category, stock, price::float AS price
         FROM products
         WHERE stock <= 8
         ORDER BY stock ASC, name ASC`
      ),
      db.query(
        `SELECT status, COUNT(*)::int AS count
         FROM orders
         GROUP BY status`
      ),
    ]);

    res.json({
      totalRevenue: ordersAgg.rows[0].total_revenue,
      totalOrders: ordersAgg.rows[0].total_orders,
      totalParts: productsAgg.rows[0].total_parts,
      totalUnits: productsAgg.rows[0].total_units,
      lowStockCount: lowStockList.rowCount,
      lowStockProducts: lowStockList.rows,
      ordersByStatus: statusBreakdown.rows,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/products
router.get('/products', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT
         p.id, p.sku, p.oem_number, p.name, p.brand, p.category,
         p.description, p.price::float AS price, p.mrp::float AS mrp,
         p.stock, p.image_url, p.specs, p.warranty, p.is_featured,
         p.created_at, p.updated_at,
         COALESCE(
           json_agg(
             jsonb_build_object(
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
       LEFT JOIN product_fitments pf ON pf.product_id = p.id
       GROUP BY p.id
       ORDER BY p.id DESC`
    );
    res.json({ products: result.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/products
router.post('/products', async (req, res, next) => {
  const {
    sku,
    oem_number,
    name,
    brand,
    category,
    description,
    price,
    mrp,
    stock,
    image_url,
    specs,
    warranty,
    is_featured,
    fitments,
  } = req.body;

  if (!sku || !name || !brand || !category || !description || price === undefined || stock === undefined) {
    return res.status(400).json({ error: 'SKU, name, brand, category, description, price, and stock are required.' });
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}` });
  }
  if (Number(price) < 0 || Number(stock) < 0) {
    return res.status(400).json({ error: 'Price and stock cannot be negative.' });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const resolvedImage =
      image_url && String(image_url).trim()
        ? String(image_url).trim()
        : 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80';

    const insertRes = await client.query(
      `INSERT INTO products (
        sku, oem_number, name, brand, category, description, price, mrp,
        stock, image_url, specs, warranty, is_featured
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        String(sku).trim().toUpperCase(),
        oem_number ? String(oem_number).trim() : null,
        String(name).trim(),
        String(brand).trim(),
        category,
        String(description).trim(),
        Number(price),
        mrp ? Number(mrp) : null,
        Number(stock),
        resolvedImage,
        JSON.stringify(specs && typeof specs === 'object' ? specs : {}),
        warranty || '12 Months Manufacturer Warranty',
        Boolean(is_featured),
      ]
    );

    const product = insertRes.rows[0];

    if (Array.isArray(fitments) && fitments.length > 0) {
      for (const f of fitments) {
        if (f.make && f.model) {
          await client.query(
            `INSERT INTO product_fitments (product_id, make, model, year_from, year_to)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (product_id, make, model, year_from, year_to) DO NOTHING`,
            [
              product.id,
              String(f.make).trim(),
              String(f.model).trim(),
              Number(f.year_from) || 2015,
              Number(f.year_to) || 2026,
            ]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.status(201).json({
      product: {
        ...product,
        price: Number(product.price),
        mrp: product.mrp ? Number(product.mrp) : null,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A product with this SKU already exists.' });
    }
    next(err);
  } finally {
    client.release();
  }
});

// PUT /api/admin/products/:id
router.put('/products/:id', async (req, res, next) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId)) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }

  const {
    sku,
    oem_number,
    name,
    brand,
    category,
    description,
    price,
    mrp,
    stock,
    image_url,
    specs,
    warranty,
    is_featured,
    fitments,
  } = req.body;

  if (category && !ALLOWED_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}` });
  }
  if (price !== undefined && Number(price) < 0) {
    return res.status(400).json({ error: 'Price cannot be negative.' });
  }
  if (stock !== undefined && Number(stock) < 0) {
    return res.status(400).json({ error: 'Stock cannot be negative.' });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query('SELECT * FROM products WHERE id = $1', [productId]);
    if (existingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found.' });
    }

    const curr = existingRes.rows[0];
    const updateRes = await client.query(
      `UPDATE products SET
         sku = $1,
         oem_number = $2,
         name = $3,
         brand = $4,
         category = $5,
         description = $6,
         price = $7,
         mrp = $8,
         stock = $9,
         image_url = $10,
         specs = $11,
         warranty = $12,
         is_featured = $13,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $14
       RETURNING *`,
      [
        sku !== undefined ? String(sku).trim().toUpperCase() : curr.sku,
        oem_number !== undefined ? (oem_number ? String(oem_number).trim() : null) : curr.oem_number,
        name !== undefined ? String(name).trim() : curr.name,
        brand !== undefined ? String(brand).trim() : curr.brand,
        category !== undefined ? category : curr.category,
        description !== undefined ? String(description).trim() : curr.description,
        price !== undefined ? Number(price) : Number(curr.price),
        mrp !== undefined ? (mrp ? Number(mrp) : null) : curr.mrp,
        stock !== undefined ? Number(stock) : curr.stock,
        image_url !== undefined && String(image_url).trim() ? String(image_url).trim() : curr.image_url,
        specs !== undefined ? JSON.stringify(specs) : JSON.stringify(curr.specs),
        warranty !== undefined ? warranty : curr.warranty,
        is_featured !== undefined ? Boolean(is_featured) : curr.is_featured,
        productId,
      ]
    );

    if (Array.isArray(fitments)) {
      await client.query('DELETE FROM product_fitments WHERE product_id = $1', [productId]);
      for (const f of fitments) {
        if (f.make && f.model) {
          await client.query(
            `INSERT INTO product_fitments (product_id, make, model, year_from, year_to)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (product_id, make, model, year_from, year_to) DO NOTHING`,
            [
              productId,
              String(f.make).trim(),
              String(f.model).trim(),
              Number(f.year_from) || 2015,
              Number(f.year_to) || 2026,
            ]
          );
        }
      }
    }

    await client.query('COMMIT');
    const updated = updateRes.rows[0];
    res.json({
      product: {
        ...updated,
        price: Number(updated.price),
        mrp: updated.mrp ? Number(updated.mrp) : null,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A product with this SKU already exists.' });
    }
    next(err);
  } finally {
    client.release();
  }
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const delRes = await db.query('DELETE FROM products WHERE id = $1 RETURNING id, name', [productId]);
    if (delRes.rowCount === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    res.json({ message: `Deleted ${delRes.rows[0].name}`, deletedId: delRes.rows[0].id });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/orders
router.get('/orders', async (_req, res, next) => {
  try {
    const ordersRes = await db.query(
      `SELECT
         o.id, o.tracking_code, o.status, o.payment_method, o.payment_status, o.payment_ref,
         o.subtotal::float AS subtotal, o.tax_amount::float AS tax_amount,
         o.shipping_cost::float AS shipping_cost, o.total_amount::float AS total_amount,
         o.shipping_address, o.created_at, o.updated_at,
         u.name AS customer_name, u.email AS customer_email,
         COALESCE(
           json_agg(
             json_build_object(
               'id', oi.id,
               'product_name', oi.product_name,
               'product_sku', oi.product_sku,
               'quantity', oi.quantity,
               'unit_price', oi.unit_price::float
             )
             ORDER BY oi.id
           ) FILTER (WHERE oi.id IS NOT NULL),
           '[]'::json
         ) AS items
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       GROUP BY o.id, u.name, u.email
       ORDER BY o.created_at DESC`
    );

    res.json({ orders: ordersRes.rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/orders/:id/status
router.patch('/orders/:id/status', async (req, res, next) => {
  const orderId = Number(req.params.id);
  const { status } = req.body;

  if (!Number.isInteger(orderId)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}` });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const currRes = await client.query(
      'SELECT id, status, payment_status FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (currRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    const curr = currRes.rows[0];
    if (status === 'Cancelled' && curr.status !== 'Cancelled') {
      const itemsRes = await client.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL',
        [orderId]
      );
      for (const item of itemsRes.rows) {
        await client.query(
          'UPDATE products SET stock = stock + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [item.quantity, item.product_id]
        );
      }
    }

    const nextPaymentStatus = status === 'Cancelled' ? 'Refunded' : curr.payment_status;
    const updateRes = await client.query(
      `UPDATE orders
       SET status = $1, payment_status = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING id, tracking_code, status, payment_status, updated_at`,
      [status, nextPaymentStatus, orderId]
    );

    await client.query('COMMIT');
    res.json({ order: updateRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// POST /api/admin/orders/:id/refund - Admin approves & processes refund for cancelled order
router.post('/orders/:id/refund', async (req, res, next) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const orderRes = await client.query(
      'SELECT id, status, payment_status, tracking_code FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (orderRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderRes.rows[0];
    if (order.status === 'Processing') {
      const itemsRes = await client.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL',
        [orderId]
      );
      for (const item of itemsRes.rows) {
        await client.query(
          'UPDATE products SET stock = stock + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [item.quantity, item.product_id]
        );
      }
    }

    const updated = await client.query(
      `UPDATE orders
       SET status = 'Cancelled', payment_status = 'Refunded', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id, tracking_code, status, payment_status, updated_at`,
      [orderId]
    );

    await client.query('COMMIT');
    res.json({ order: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// DELETE /api/admin/orders/:id
router.delete('/orders/:id', async (req, res, next) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const orderRes = await client.query(
      'SELECT id, status, tracking_code FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (orderRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderRes.rows[0];
    if (order.status === 'Processing') {
      const itemsRes = await client.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL',
        [orderId]
      );
      for (const item of itemsRes.rows) {
        await client.query(
          'UPDATE products SET stock = stock + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [item.quantity, item.product_id]
        );
      }
    }

    await client.query('DELETE FROM orders WHERE id = $1', [orderId]);
    await client.query('COMMIT');

    res.json({ message: `Deleted Order #${order.id} (${order.tracking_code})`, deletedId: order.id });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
