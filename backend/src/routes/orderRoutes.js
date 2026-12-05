const crypto = require('crypto');
const express = require('express');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');
const { sendOrderConfirmationEmail } = require('../config/mailer');

const router = express.Router();

router.use(authenticateToken);

function generateTrackingCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `TRK-${suffix}`;
}

function validateAddress(addr, label) {
  if (!addr || typeof addr !== 'object') {
    return `${label} address is required.`;
  }
  const required = ['fullName', 'phone', 'line1', 'city', 'state', 'postalCode'];
  for (const field of required) {
    if (!addr[field] || !String(addr[field]).trim()) {
      return `${label} ${field} is required.`;
    }
  }
  return null;
}

// POST /api/orders & POST /api/orders/checkout - Transactional checkout with FOR UPDATE row locking
async function handleCreateOrder(req, res, next) {
  const { shippingAddress, billingAddress, paymentMethod, paymentRef } = req.body;

  const shippingErr = validateAddress(shippingAddress, 'Shipping');
  if (shippingErr) return res.status(400).json({ error: shippingErr });

  const resolvedBilling = billingAddress || shippingAddress;
  const billingErr = validateAddress(resolvedBilling, 'Billing');
  if (billingErr) return res.status(400).json({ error: billingErr });

  const allowedMethods = ['Card', 'UPI', 'NetBanking'];
  if (!allowedMethods.includes(paymentMethod)) {
    return res.status(400).json({ error: 'Payment method must be Card, UPI, or NetBanking.' });
  }

  const client = await db.getClient();
  let committedOrder = null;
  let committedItems = [];

  try {
    await client.query('BEGIN');

    // Fetch cart items for user
    const cartRes = await client.query(
      'SELECT product_id, quantity FROM cart_items WHERE user_id = $1 ORDER BY product_id ASC',
      [req.user.id]
    );

    if (cartRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const cartRows = cartRes.rows;
    const productIds = cartRows.map((c) => c.product_id);

    // Lock product rows deterministically to prevent concurrent overselling / deadlocks
    const lockedProductsRes = await client.query(
      `SELECT id, sku, name, price::float AS price, stock, image_url
       FROM products
       WHERE id = ANY($1::int[])
       ORDER BY id ASC
       FOR UPDATE`,
      [productIds]
    );

    const productMap = new Map(lockedProductsRes.rows.map((p) => [p.id, p]));

    let subtotal = 0;
    const lineItems = [];

    for (const cartRow of cartRows) {
      const product = productMap.get(cartRow.product_id);
      if (!product) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'One or more products in your cart no longer exist.' });
      }
      if (product.stock < cartRow.quantity) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: `Insufficient stock for ${product.name}. Requested ${cartRow.quantity}, available ${product.stock}.`,
        });
      }

      const lineTotal = Number(product.price) * cartRow.quantity;
      subtotal += lineTotal;
      lineItems.push({
        product_id: product.id,
        product_name: product.name,
        product_sku: product.sku,
        product_image: product.image_url,
        quantity: cartRow.quantity,
        unit_price: Number(product.price),
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const taxAmount = Number((subtotal * 0.18).toFixed(2));
    const shippingCost = subtotal >= 2999 ? 0 : 149;
    const totalAmount = Number((subtotal + taxAmount + shippingCost).toFixed(2));

    // Deduct stock atomically
    for (const item of lineItems) {
      await client.query(
        'UPDATE products SET stock = stock - $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [item.quantity, item.product_id]
      );
    }

    // Generate unique tracking code
    let trackingCode = generateTrackingCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const exists = await client.query(
        'SELECT 1 FROM orders WHERE tracking_code = $1',
        [trackingCode]
      );
      if (exists.rowCount === 0) break;
      trackingCode = generateTrackingCode();
    }

    const resolvedPaymentRef =
      paymentRef && String(paymentRef).trim()
        ? String(paymentRef).trim()
        : `PAY-${paymentMethod.toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const orderInsert = await client.query(
      `INSERT INTO orders (
        user_id, tracking_code, status, payment_method, payment_status, payment_ref,
        subtotal, tax_amount, shipping_cost, total_amount, shipping_address, billing_address
      ) VALUES ($1, $2, 'Processing', $3, 'Paid', $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        req.user.id,
        trackingCode,
        paymentMethod,
        resolvedPaymentRef,
        subtotal,
        taxAmount,
        shippingCost,
        totalAmount,
        JSON.stringify(shippingAddress),
        JSON.stringify(resolvedBilling),
      ]
    );

    committedOrder = orderInsert.rows[0];

    for (const item of lineItems) {
      const oiRes = await client.query(
        `INSERT INTO order_items (
          order_id, product_id, product_name, product_sku, product_image, quantity, unit_price
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          committedOrder.id,
          item.product_id,
          item.product_name,
          item.product_sku,
          item.product_image,
          item.quantity,
          item.unit_price,
        ]
      );
      committedItems.push(oiRes.rows[0]);
    }

    // Clear user's cart
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [req.user.id]);

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }

  // Send email confirmation outside transaction so email latency/errors never roll back an order
  const emailReceipt = await sendOrderConfirmationEmail({
    toEmail: req.user.email,
    customerName: req.user.name,
    order: committedOrder,
    items: committedItems,
  });

  res.status(201).json({
    order: {
      ...committedOrder,
      subtotal: Number(committedOrder.subtotal),
      tax_amount: Number(committedOrder.tax_amount),
      shipping_cost: Number(committedOrder.shipping_cost),
      total_amount: Number(committedOrder.total_amount),
      items: committedItems.map((i) => ({ ...i, unit_price: Number(i.unit_price) })),
    },
    emailReceipt,
  });
}

router.post('/', handleCreateOrder);
router.post('/checkout', handleCreateOrder);

// GET /api/orders/my - Customer Order History
router.get('/my', async (req, res, next) => {
  try {
    const ordersRes = await db.query(
      `SELECT
         o.id, o.tracking_code, o.status, o.payment_method, o.payment_status, o.payment_ref,
         o.subtotal::float AS subtotal, o.tax_amount::float AS tax_amount,
         o.shipping_cost::float AS shipping_cost, o.total_amount::float AS total_amount,
         o.shipping_address, o.billing_address, o.created_at, o.updated_at,
         COALESCE(
           json_agg(
             json_build_object(
               'id', oi.id,
               'product_id', oi.product_id,
               'product_name', oi.product_name,
               'product_sku', oi.product_sku,
               'product_image', oi.product_image,
               'quantity', oi.quantity,
               'unit_price', oi.unit_price::float
             )
             ORDER BY oi.id
           ) FILTER (WHERE oi.id IS NOT NULL),
           '[]'::json
         ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    res.json({ orders: ordersRes.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id
router.get('/:id', async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const orderRes = await db.query(
      `SELECT
         o.id, o.user_id, o.tracking_code, o.status, o.payment_method, o.payment_status, o.payment_ref,
         o.subtotal::float AS subtotal, o.tax_amount::float AS tax_amount,
         o.shipping_cost::float AS shipping_cost, o.total_amount::float AS total_amount,
         o.shipping_address, o.billing_address, o.created_at, o.updated_at,
         COALESCE(
           json_agg(
             json_build_object(
               'id', oi.id,
               'product_id', oi.product_id,
               'product_name', oi.product_name,
               'product_sku', oi.product_sku,
               'product_image', oi.product_image,
               'quantity', oi.quantity,
               'unit_price', oi.unit_price::float
             )
             ORDER BY oi.id
           ) FILTER (WHERE oi.id IS NOT NULL),
           '[]'::json
         ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.id = $1
       GROUP BY o.id`,
      [orderId]
    );

    if (orderRes.rowCount === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderRes.rows[0];
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden.' });
    }

    res.json({ order });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/:id/cancel - Customer cancels an order while still Processing
router.post('/:id/cancel', async (req, res, next) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const orderRes = await client.query(
      'SELECT id, user_id, status, tracking_code FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (orderRes.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orderRes.rows[0];
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Forbidden.' });
    }

    if (order.status !== 'Processing') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `Cannot cancel an order that is already ${order.status}.`,
      });
    }

    // Restore stock atomically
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

    const updated = await client.query(
      `UPDATE orders
       SET status = 'Cancelled', payment_status = 'Refund Pending', updated_at = CURRENT_TIMESTAMP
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

module.exports = router;
