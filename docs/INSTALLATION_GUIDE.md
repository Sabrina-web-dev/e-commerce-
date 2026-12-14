# BookNest Installation & Deployment Guide

## 1. Prerequisites
- **Node.js:** v18.0.0 or higher (tested on Node.js v22.13.1)
- **npm:** v9+
- **PostgreSQL:** v15+ (tested on PostgreSQL 17.0)
- **Git:** v2.30+

---

## 2. Local Development Setup

### Step 1: Clone the Repository
```bash
git clone https://github.com/Sabrina-web-dev/e-commerce-.git
cd e-commerce-
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Configure Environment Variables
Copy `.env.example` to `.env` and fill in your local PostgreSQL password and a strong random JWT secret:

```bash
cp .env.example .env
```

Example `.env` values for local development:
```env
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=booknest_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password_here
DATABASE_URL=
DB_SSL=false
JWT_SECRET=replace_with_a_strong_64_char_random_secret
JWT_EXPIRES_IN=24h
CORS_ORIGIN=http://localhost:3000
```

> **Security Note:** `.env` is listed in `.gitignore` and must never be committed to version control.

### Step 4: Initialize & Seed the PostgreSQL Database
This script automatically creates `booknest_db` (if missing), builds all 6 tables from `sql/schema.sql`, and inserts demo users, 6 categories, 12 books, sample reviews, and sample orders:

```bash
npm run db:init
```

### Step 5: Run Automated Tests
```bash
npm test
```

### Step 6: Start the Application
```bash
npm start
```
Open `http://localhost:3000` in your browser.

---

## 3. Cloud Production Deployment (Render + PostgreSQL)

The repository includes a ready-to-use `render.yaml` Infrastructure-as-Code blueprint.

### Option A: One-Click Blueprint Deploy on Render
1. Push your repository to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com), click **New +** -> **Blueprint**.
3. Connect the `Sabrina-web-dev/e-commerce-` repository.
4. Render reads `render.yaml`, provisions the managed PostgreSQL database (`booknest-postgres`), sets `DATABASE_URL`, auto-generates `JWT_SECRET`, and runs:
   - **Build Command:** `npm install && npm run db:init`
   - **Start Command:** `npm start`
5. After deployment completes, set `CORS_ORIGIN` in the Render Web Service **Environment** tab to your live `https://<your-service>.onrender.com` URL.

### Option B: External PostgreSQL (e.g., Neon) + Render Web Service
1. Create a PostgreSQL database on Neon or Render and copy its `DATABASE_URL`.
2. Create a Render **Web Service** pointing to your GitHub repo.
3. Configure Environment Variables:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-cloud-postgres-connection-string>`
   - `DB_SSL=true`
   - `JWT_SECRET=<64-char-random-hex-secret>`
   - `JWT_EXPIRES_IN=24h`
   - `CORS_ORIGIN=https://<your-app-domain>`
4. Verify deployment health at `https://<your-app-domain>/api/health`.
