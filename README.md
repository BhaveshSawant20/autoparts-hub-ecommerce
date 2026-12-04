# AutoParts Hub — Full-Stack Automotive Parts E-Commerce Platform

[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-38B2AC?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2018-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

> **Live Demo (Vercel):** [https://autoparts-hub-seven.vercel.app](https://autoparts-hub-seven.vercel.app)  
> **Live API (Render):** [https://autoparts-hub-api.onrender.com/api/health](https://autoparts-hub-api.onrender.com/api/health)

**AutoParts Hub** is a production-ready, full-stack automotive parts e-commerce platform developed for the **Upskill Campus & UniConverge Technologies Pvt. Ltd. (UCT) Full Stack Internship**. It delivers OEM-verified automotive part discovery, Make/Model/Year vehicle fitment filtering, persistent cross-session shopping cart merging, atomic PostgreSQL transactional checkout, simulated multi-mode payment processing, email receipts, and a role-protected Admin Operations Console.

---

## System Architecture

```mermaid
flowchart LR
    User["Customer / Admin Browser"] -->|"React + Vite + Tailwind"| Router["React Router DOM"]
    Router -->|"AuthContext & CartContext"| Axios["Axios HTTP Client (JWT Bearer)"]
    Axios -->|"REST API (/api/*)"| Express["Node.js + Express.js API"]
    Express -->|"JWT & Role Middleware"| Routes["Auth / Products / Cart / Orders / Admin"]
    Routes -->|"pg Pool + Row Locking (FOR UPDATE)"| PG[("PostgreSQL Database")]
    Routes -->|"Order Receipt"| Mailer["Nodemailer (SMTP / Ethereal / Console Fallback)"]
```

---

## Key Features

- **Role-Based JWT Authentication:** Registration and sign-in with `bcryptjs` password hashing and `jsonwebtoken` (`customer` and `admin` roles).
- **Vehicle Fitment Search:** Filter parts across 7 categories (`Brake Pads`, `Batteries`, `Tires`, `Engine Parts`, `Lights`, `Electronics`, `Tools`) by **Make**, **Model**, **Year**, and real-time **Keyword / SKU / OEM #** search.
- **Product Detail & Reviews:** Full technical specs, OEM fitment table, live warehouse stock status, verified buyer ratings/reviews (with review submission for authenticated users), and **Related & Alternate Parts**.
- **Persistent Cart & Guest Merge:** Guest carts stored in `localStorage` automatically merge into the PostgreSQL `cart_items` table upon sign-in while respecting live stock limits.
- **Transactional Checkout & Payment Simulation:** Shipping/billing address capture, interactive test-mode Payment Gateway modal (**Card**, **UPI**, **NetBanking**), and PostgreSQL `BEGIN / COMMIT / ROLLBACK` transactions using `SELECT ... FOR UPDATE` row locking to deduct stock atomically, generate a unique `TRK-XXXX` tracking code, clear the cart, and trigger a Nodemailer order confirmation receipt.
- **Customer Order History (`/orders`):** Visual order progression (`Processing` → `Shipped` → `Delivered`), tracking code, payment reference, and itemized invoice breakdown.
- **Admin Dashboard (`/admin`):** Protected administrator console with KPI overview cards (Total Revenue, Total Orders, Low Stock Alerts, Total Parts), full Inventory CRUD, and Order Status management.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18 (Vite), Tailwind CSS, React Router DOM v6, Axios, Lucide Icons |
| **Backend** | Node.js, Express.js, `jsonwebtoken`, `bcryptjs`, `nodemailer`, `cors`, `dotenv` |
| **Database** | PostgreSQL (`pg` driver) with relational schema, indexes, and JSONB specs |

---

## Getting Started

### Prerequisites
- **Node.js** v18+ (tested on Node v24)
- **PostgreSQL** 14+ running locally on port `5432`

### 1. Configure Environment Variables

**Backend (`backend/.env`):**
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=5432
DB_NAME=autoparts_hub
DB_USER=postgres
DB_PASSWORD=postgres

JWT_SECRET=autoparts_hub_super_secret_uct_internship_key_2026
JWT_EXPIRES_IN=7d

SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="AutoParts Hub <orders@autopartshub.com>"
```

**Frontend (`frontend/.env`):**
```env
VITE_API_URL=http://localhost:5000/api
```

### 2. Initialize Database & Seed Data

```bash
cd backend
npm install
npm run db:init
```
`npm run db:init` automatically creates the `autoparts_hub` database if missing, executes `schema.sql`, seeds 14 automotive parts with vehicle fitments and reviews, and provisions the demo accounts.

### 3. Start Backend & Frontend Servers

In terminal 1 (Backend):
```bash
cd backend
npm run dev
```

In terminal 2 (Frontend):
```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@autopartshub.com` | `Admin@123` |
| **Demo Customer** | `bhavesh@autopartshub.com` | `User@123` |

*(The Login page also provides one-click Demo Customer and Demo Admin fill buttons.)*

---

## API Endpoint Reference

### Authentication (`/api/auth` — `authRoutes.js`)
- `POST /api/auth/register` — Register a new customer account
- `POST /api/auth/login` — Authenticate and receive JWT token
- `GET /api/auth/me` — Fetch currently authenticated user profile

### Products & Fitment (`/api/products` — `productRoutes.js`)
- `GET /api/products` — List/filter products (`category`, `make`, `model`, `year`, `search`, `featured`, `sort`)
- `GET /api/products/filters` — Fetch distinct categories, vehicle makes, models-by-make, and year range
- `GET /api/products/:id` — Fetch product details, fitments, and reviews
- `GET /api/products/:id/related` — Fetch up to 4 related or alternate parts
- `POST /api/products/:id/reviews` — Submit or update a verified review (Auth required)

### Persistent Cart (`/api/cart`, Auth required — `cartRoutes.js`)
- `GET /api/cart` — Get logged-in user's cart items with live stock
- `POST /api/cart` — Add item or increment quantity
- `POST /api/cart/merge` — Merge guest `localStorage` cart into PostgreSQL on login
- `PUT /api/cart/:productId` — Set exact item quantity
- `DELETE /api/cart/:productId` — Remove item from cart
- `DELETE /api/cart` — Clear user cart

### Orders (`/api/orders`, Auth required — `orderRoutes.js`)
- `POST /api/orders` (and `POST /api/orders/checkout`) — Transactional checkout (`FOR UPDATE` stock lock, `TRK-XXXX` code, email receipt)
- `GET /api/orders/my` — Retrieve customer's order history
- `GET /api/orders/:id` — Retrieve single order details

### Admin Operations (`/api/admin`, Admin Role required — `adminRoutes.js`)
- `GET /api/admin/stats` — Revenue, order count, total parts, and low-stock alerts
- `GET /api/admin/products` — Full inventory table with fitments
- `POST /api/admin/products` — Create new automotive part
- `PUT /api/admin/products/:id` — Update part details, price, or stock
- `DELETE /api/admin/products/:id` — Delete part from catalog
- `GET /api/admin/orders` — View all customer orders
- `PATCH /api/admin/orders/:id/status` — Transition order status (`Processing` → `Shipped` → `Delivered`)

---

## Live Deployment Guide (Neon + Render + Vercel)

### 1. Database Setup — Neon (Free PostgreSQL)
1. Create a free project in [Neon](https://neon.tech/) and copy the pooled/direct connection string (`postgresql://...?sslmode=require`).
2. Seed the remote database once from your terminal (`backend/`):
   ```powershell
   cd backend
   $env:DATABASE_URL="<YOUR_NEON_CONNECTION_STRING>"
   npm run db:init
   ```

### 2. Backend Hosting — Render (`render.yaml`)
1. Create a **New Web Service** (or Blueprint from `render.yaml`) connected to this GitHub repository.
2. Configure:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node src/server.js`
   - **Health Check Path:** `/api/health`
3. Set Render Environment Variables:

| Variable | Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | `<YOUR_NEON_CONNECTION_STRING>` |
| `JWT_SECRET` | `<RANDOM_64_CHAR_SECRET>` |
| `CLIENT_URL` | `https://<your-app>.vercel.app` |

### 3. Frontend Hosting — Vercel
1. Import the GitHub repository in [Vercel](https://vercel.com/) with **Root Directory** set to `frontend` (Framework Preset: **Vite**).
2. Set Vercel Environment Variable:

| Variable | Value |
| :--- | :--- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |

3. `frontend/vercel.json` automatically enables SPA history rewrites for `/catalog`, `/cart`, `/checkout`, `/orders`, and `/admin`.
4. After Vercel deploys, copy your live `https://<your-app>.vercel.app` URL back into Render's `CLIENT_URL` and trigger a redeploy if needed.
