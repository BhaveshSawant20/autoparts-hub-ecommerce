# Final Internship Project Report
## AutoParts Hub — Full-Stack E-Commerce Platform for Automotive Parts

**Submitted by:** Bhavesh Sawant  
**Program:** Full Stack Web Development Internship  
**Organizations:** Upskill Campus & UniConverge Technologies Pvt. Ltd. (UCT)  
**Technology Stack:** React (Vite), Tailwind CSS, Node.js, Express.js, PostgreSQL, JWT, Nodemailer  

---

## 1. About UniConverge Technologies Pvt. Ltd. (UCT) & Upskill Campus

**UniConverge Technologies Pvt. Ltd. (UCT)** is an enterprise software engineering, IoT, cloud, and digital transformation company focused on building scalable technology solutions for modern businesses. Through its industry-aligned training initiative **Upskill Campus**, UCT bridges the gap between academic fundamentals and production software engineering by mentoring interns through real-world architecture, full-stack implementation, database transaction design, and industry-standard deployment practices.

During this internship, the primary objective was to conceptualize, architect, implement, and verify an end-to-end production-grade e-commerce application solving real operational challenges in the automotive aftermarket sector.

---

## 2. Background of the Project

India's automotive aftermarket is rapidly shifting from fragmented local spare-parts counters to organized digital procurement platforms. Unlike general consumer e-commerce, selling automotive spare parts requires **vehicle-specific compatibility verification (Make, Model, Year)**, **OEM cross-referencing**, **real-time inventory accuracy** to avoid backorders on critical repair components, and **transparent shipment tracking** for both individual vehicle owners and independent garages.

**AutoParts Hub** was engineered from scratch to model a complete digital automotive parts storefront and operations backend addressing these domain-specific requirements.

---

## 3. Problem Statement & Industrial Relevance

### Problem Statement
Traditional generic e-commerce templates fail automotive parts buyers and sellers in four key areas:
1. **Fitment Ambiguity:** Customers struggle to verify whether a brake pad, battery, or filter fits their exact vehicle Make, Model, and Manufacturing Year.
2. **Cart Continuity Loss:** Guests browsing parts before signing in lose selected items upon authentication, or experience checkout failures when stock changes.
3. **Inventory Overselling:** Concurrent checkouts without database-level row locking can sell the last unit of a critical part to multiple buyers simultaneously.
4. **Operational Visibility:** Store managers lack real-time low-stock alerts and streamlined order lifecycle controls (`Processing` → `Shipped` → `Delivered`).

### Industrial Relevance
By implementing relational vehicle fitment mapping (`product_fitments`), stock-clamped guest-to-DB cart merging, PostgreSQL pessimistic row locking (`SELECT ... FOR UPDATE`), and a role-guarded Admin Console, AutoParts Hub demonstrates patterns directly applicable to production B2C and B2B automotive supply chains.

---

## 4. System Architecture & Database Design

### 4.1 Three-Tier System Architecture

```mermaid
flowchart TB
    subgraph Client ["Presentation Tier (React + Vite + Tailwind CSS)"]
        UI["Pages: Home, Catalog, Detail, Cart, Checkout, Orders, Admin"]
        CTX["State: AuthContext, CartContext, ToastContext"]
        API["Axios Client with JWT Interceptor"]
        UI --> CTX --> API
    end

    subgraph Server ["Application Tier (Node.js + Express.js)"]
        MW["Middleware: CORS, JSON Parser, JWT Auth, Role Guard, Error Handler"]
        RT["REST Controllers (authRoutes.js, productRoutes.js, cartRoutes.js, orderRoutes.js, adminRoutes.js)"]
        MAIL["Nodemailer Service (SMTP / Ethereal / Console Fallback)"]
        MW --> RT --> MAIL
    end

    subgraph Data ["Data Tier (PostgreSQL 18)"]
        DB[("autoparts_hub Database")]
    end

    API <-->|"HTTPS / JSON"| MW
    RT <-->|"Parameterized SQL & ACID Transactions"| DB
```

### 4.2 Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ CART_ITEMS : owns
    USERS ||--o{ ORDERS : places
    USERS ||--o{ REVIEWS : writes
    PRODUCTS ||--o{ PRODUCT_FITMENTS : fits
    PRODUCTS ||--o{ CART_ITEMS : referenced_in
    PRODUCTS ||--o{ REVIEWS : receives
    PRODUCTS ||--o{ ORDER_ITEMS : ordered_as
    ORDERS ||--|{ ORDER_ITEMS : contains

    USERS {
        serial id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        varchar phone
    }
    PRODUCTS {
        serial id PK
        varchar sku UK
        varchar oem_number
        varchar name
        varchar brand
        varchar category
        numeric price
        int stock
        jsonb specs
    }
    PRODUCT_FITMENTS {
        serial id PK
        int product_id FK
        varchar make
        varchar model
        int year_from
        int year_to
    }
    CART_ITEMS {
        serial id PK
        int user_id FK
        int product_id FK
        int quantity
    }
    ORDERS {
        serial id PK
        int user_id FK
        varchar tracking_code UK
        varchar status
        varchar payment_method
        numeric total_amount
        jsonb shipping_address
    }
    ORDER_ITEMS {
        serial id PK
        int order_id FK
        int product_id FK
        varchar product_name
        int quantity
        numeric unit_price
    }
    REVIEWS {
        serial id PK
        int product_id FK
        int user_id FK
        int rating
        text comment
        boolean verified_purchase
    }
```

### 4.3 Schema Highlights
- **`products` & `product_fitments`:** Separates part metadata (including flexible `JSONB` technical specifications) from normalized `make`, `model`, `year_from`, and `year_to` fitment ranges, indexed via `idx_fitments_make_model_year`.
- **`cart_items`:** Enforces a `UNIQUE(user_id, product_id)` constraint enabling idempotent PostgreSQL `ON CONFLICT DO UPDATE` upserts during cart additions and guest cart merges.
- **`orders` & `order_items`:** Captures point-in-time product snapshots (`product_name`, `product_sku`, `unit_price`) so historical invoices remain immutable even if catalog prices or names are later updated by an admin.

---

## 5. Implementation Details

### 5.1 Authentication & Role-Based Access Control (`authRoutes.js`)
- Passwords are salted and hashed with `bcryptjs` (10 salt rounds).
- Successful login/registration issues an HMAC-SHA256 JWT containing `{ id, email, name, role }`.
- Express middleware (`authenticateToken`, `requireAdmin`) protects private routes (`/api/cart`, `/api/orders`, `/api/admin`), while React `ProtectedRoute` components enforce client-side route guards.
- Default seeded accounts (`admin@autopartshub.com` and `bhavesh@autopartshub.com`) are provisioned idempotently by `backend/src/db/initDb.js`.

### 5.2 Vehicle Fitment Search & Product Discovery (`productRoutes.js`)
- `GET /api/products/filters` aggregates available categories, vehicle makes, models grouped by make, and year ranges directly from PostgreSQL.
- `GET /api/products` dynamically constructs parameterized SQL `WHERE` clauses using `EXISTS (SELECT 1 FROM product_fitments ...)` for Make/Model/Year matching combined with case-insensitive `ILIKE` search across part name, SKU, OEM number, brand, and description.
- `GET /api/products/:id/related` recommends up to 4 alternate or companion parts matching either the same category or shared compatible vehicle makes.

### 5.3 Persistent Cart & Guest Merge Pipeline (`cartRoutes.js`)
- Unauthenticated shoppers store cart items in `localStorage` (`aph_guest_cart`).
- Upon sign-in, `CartContext` detects the authenticated state and dispatches `POST /api/cart/merge`.
- Inside an ACID transaction, the backend sums existing DB cart quantities with guest quantities and clamps every item to live `products.stock`, returning adjustment notices if any item exceeded warehouse availability.

### 5.4 Transactional Checkout, Payment Simulation & Email Receipts (`orderRoutes.js`)
- The frontend `PaymentModal` simulates **Card**, **UPI**, and **NetBanking** authorization with field validation and generates a test payment reference.
- `POST /api/orders` (and `POST /api/orders/checkout`) executes an atomic PostgreSQL transaction:
  1. `BEGIN` transaction.
  2. Locks all cart product rows in deterministic `ORDER BY id ASC` order using `SELECT ... FOR UPDATE` to prevent race conditions and deadlocks.
  3. Validates `product.stock >= requested_quantity` (rolling back with HTTP `409 Conflict` if insufficient).
  4. Computes subtotal, 18% GST, and shipping (free ≥ ₹2,999, else ₹149) using authoritative database prices.
  5. Deducts stock, generates a unique `TRK-XXXX` tracking code, creates `orders` and `order_items` records, and clears `cart_items`.
  6. Executes `COMMIT`.
- Post-commit, `sendOrderConfirmationEmail` dispatches an HTML invoice summary via Nodemailer, falling back cleanly from configured SMTP to Ethereal test accounts or JSON console logging so checkout never fails in offline or unconfigured environments.

### 5.5 Admin Operations Dashboard (`adminRoutes.js`)
- Restricted to `role === 'admin'`.
- Displays real-time KPIs: Total Revenue, Total Orders, Low Stock Alerts (`stock <= 8`), and Total Parts/Units.
- Supports full Create, Read, Update, and Delete (CRUD) operations on parts including vehicle fitment mappings, plus one-click order status transitions (`Processing` → `Shipped` → `Delivered`).

---

## 6. Results & Test Cases Summary

| Test ID | Feature Area | Scenario Verified | Expected Outcome | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | DB Initializer | Run `npm run db:init` on clean/existing DB | Creates `autoparts_hub`, applies `schema.sql`, seeds 14 parts, fitments, users, reviews | **Pass** |
| **TC-02** | Authentication | Login as Admin & Customer; access `/admin` as Customer | JWT issued; `/admin` blocked with `403` for non-admin users | **Pass** |
| **TC-03** | Fitment Search | Filter by Make (`Maruti Suzuki`), Model (`Swift`), Year (`2021`) | Returns only compatible parts (`Brembo Brake Pads`, `Amaron Battery`, etc.) | **Pass** |
| **TC-04** | Guest Cart Merge | Add item as guest, log in as `bhavesh@autopartshub.com` | Guest items merged into `cart_items`, clamped to live stock | **Pass** |
| **TC-05** | Transactional Checkout | Checkout via UPI modal with valid address | Stock decremented atomically, `TRK-XXXX` created, cart cleared, email logged | **Pass** |
| **TC-06** | Over-Stock Guard | Attempt checkout or cart update exceeding live stock | Transaction rolled back / rejected with HTTP `409` | **Pass** |
| **TC-07** | Admin CRUD & Orders | Add/edit product and update order status to `Shipped` | Catalog updated immediately; customer `/orders` reflects `Shipped` | **Pass** |

---

## 7. Key Learnings & Conclusion

### Key Learnings
- **ACID Concurrency Control:** Implementing `SELECT ... FOR UPDATE` with deterministic row ordering highlighted how production e-commerce systems prevent inventory overselling and database deadlocks.
- **Resilient Service Integration:** Designing Nodemailer with graceful Ethereal and console fallbacks ensures third-party SMTP outages never disrupt core order-creation transactions.
- **Full-Stack State Synchronization:** Coordinating React Context (`AuthContext` + `CartContext`) with REST APIs and `localStorage` provides seamless guest-to-authenticated user continuity.

### Conclusion
**AutoParts Hub** fulfills all functional, architectural, and aesthetic requirements for a modern automotive e-commerce platform. Built with clean modular code, relational PostgreSQL integrity, and responsive industrial UI design, the project is ready for demonstration, evaluation, and further production scaling (such as live payment gateway webhooks and multi-warehouse shipping zones).
