const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const db = require('../config/db');

async function ensureDatabaseExists() {
  const dbName = process.env.DB_NAME || 'autoparts_hub';
  const adminClient = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: 'postgres',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    connectionTimeoutMillis: 5000,
  });

  try {
    await adminClient.connect();
    const res = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName]
    );
    if (res.rowCount === 0) {
      // Safe identifier quoting for database creation
      const safeDbName = `"${dbName.replace(/"/g, '""')}"`;
      await adminClient.query(`CREATE DATABASE ${safeDbName}`);
      console.log(`[DB Init] Created database "${dbName}"`);
    }
  } finally {
    await adminClient.end().catch(() => {});
  }
}

async function seedUsersAndEngagement() {
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const userHash = await bcrypt.hash('User@123', 10);

  await db.query(
    `INSERT INTO users (name, email, password_hash, role, phone)
     VALUES
       ('AutoParts Admin', 'admin@autopartshub.com', $1, 'admin', '+91-9876543210'),
       ('Bhavesh Sawant', 'bhavesh@autopartshub.com', $2, 'customer', '+91-9820012345')
     ON CONFLICT (email) DO NOTHING`,
    [adminHash, userHash]
  );

  const userRes = await db.query(
    "SELECT id FROM users WHERE email = 'bhavesh@autopartshub.com' LIMIT 1"
  );
  if (userRes.rowCount === 0) return;
  const demoUserId = userRes.rows[0].id;

  // Seed initial reviews if none exist
  const reviewCount = await db.query('SELECT COUNT(*)::int AS cnt FROM reviews');
  if (reviewCount.rows[0].cnt === 0) {
    const sampleReviews = [
      {
        sku: 'APH-BRK-101',
        rating: 5,
        title: 'Zero brake dust & crisp stopping power',
        comment:
          'Installed on my 2021 Maruti Swift ZXi. Fitment was exact OEM spec, zero squealing even in heavy monsoon traffic.',
        verified: true,
      },
      {
        sku: 'APH-BAT-201',
        rating: 5,
        title: 'Instant cold cranking every morning',
        comment:
          'Replaced my 4-year-old OEM battery on Honda City. Fresh manufacturing date and very sturdy terminal clamps.',
        verified: true,
      },
      {
        sku: 'APH-ELC-601',
        rating: 4,
        title: 'Accurate live RPM and coolant telemetry',
        comment:
          'Paired in 10 seconds with Android OBD app. Cleared an O2 sensor check-engine warning easily.',
        verified: true,
      },
      {
        sku: 'APH-TLS-701',
        rating: 5,
        title: 'Workshop-grade torque click precision',
        comment:
          'Used the torque wrench for lug nuts and caliper bolts. Chrome finish and carrying case feel solid.',
        verified: false,
      },
    ];

    for (const r of sampleReviews) {
      const prod = await db.query('SELECT id FROM products WHERE sku = $1', [r.sku]);
      if (prod.rowCount > 0) {
        await db.query(
          `INSERT INTO reviews (product_id, user_id, rating, title, comment, verified_purchase)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (product_id, user_id) DO NOTHING`,
          [prod.rows[0].id, demoUserId, r.rating, r.title, r.comment, r.verified]
        );
      }
    }
  }

  // Seed one historical delivered order for demo customer so My Orders is populated immediately
  const orderCount = await db.query(
    'SELECT COUNT(*)::int AS cnt FROM orders WHERE user_id = $1',
    [demoUserId]
  );
  if (orderCount.rows[0].cnt === 0) {
    const prod1 = await db.query(
      "SELECT id, name, sku, price, image_url FROM products WHERE sku = 'APH-BRK-101' LIMIT 1"
    );
    const prod2 = await db.query(
      "SELECT id, name, sku, price, image_url FROM products WHERE sku = 'APH-ENG-401' LIMIT 1"
    );
    if (prod1.rowCount > 0 && prod2.rowCount > 0) {
      const p1 = prod1.rows[0];
      const p2 = prod2.rows[0];
      const subtotal = Number(p1.price) + Number(p2.price) * 2;
      const tax = Number((subtotal * 0.18).toFixed(2));
      const shipping = 0;
      const total = Number((subtotal + tax + shipping).toFixed(2));

      const address = {
        fullName: 'Bhavesh Sawant',
        phone: '+91-9820012345',
        line1: '402 Industrial Estate Link Road, Andheri West',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400053',
        country: 'India',
      };

      const orderRes = await db.query(
        `INSERT INTO orders (
          user_id, tracking_code, status, payment_method, payment_status, payment_ref,
          subtotal, tax_amount, shipping_cost, total_amount, shipping_address, billing_address
        ) VALUES ($1, $2, 'Delivered', 'UPI', 'Paid', 'UPI-DEMO-984210', $3, $4, $5, $6, $7, $7)
        RETURNING id`,
        [demoUserId, 'TRK-8429', subtotal, tax, shipping, total, JSON.stringify(address)]
      );

      const orderId = orderRes.rows[0].id;
      await db.query(
        `INSERT INTO order_items (order_id, product_id, product_name, product_sku, product_image, quantity, unit_price)
         VALUES
           ($1, $2, $3, $4, $5, 1, $6),
           ($1, $7, $8, $9, $10, 2, $11)`,
        [
          orderId,
          p1.id, p1.name, p1.sku, p1.image_url, p1.price,
          p2.id, p2.name, p2.sku, p2.image_url, p2.price,
        ]
      );
    }
  }
}

async function ensureOrderCancelConstraint() {
  await db.query(`
    ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
    ALTER TABLE orders ADD CONSTRAINT orders_status_check
      CHECK (status IN ('Processing', 'Shipped', 'Delivered', 'Cancelled'));
  `);
}

async function initializeDatabase({ skipIfTablesExist = false } = {}) {
  if (!process.env.DATABASE_URL) {
    await ensureDatabaseExists();
  }

  if (skipIfTablesExist) {
    const check = await db.query(
      "SELECT to_regclass('public.products') AS tbl"
    );
    if (check.rows[0] && check.rows[0].tbl) {
      await ensureOrderCancelConstraint();
      await seedUsersAndEngagement();
      return;
    }
  }

  const schemaPath = path.resolve(__dirname, '../../schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await db.query(schemaSql);
  await ensureOrderCancelConstraint();
  await seedUsersAndEngagement();
  console.log('[DB Init] Schema applied and seed data verified successfully.');
}

if (require.main === module) {
  initializeDatabase({ skipIfTablesExist: false })
    .then(async () => {
      console.log('[DB Init] Database initialization complete.');
      await db.pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[DB Init] Failed:', err.message);
      await db.pool.end().catch(() => {});
      process.exit(1);
    });
}

module.exports = { initializeDatabase };
