# BookNest — Full-Stack Online Bookstore E-Commerce Platform

**Module:** Web Development (`UDE5007CM`) — Coventry University Group Coursework  
**Live Deployment:** https://booknest-ecommerce.onrender.com  
**Repository:** https://github.com/Sabrina-web-dev/e-commerce-  
**Stack:** Node.js, Express.js, PostgreSQL, Bootstrap 5, Vanilla ES6 JavaScript

BookNest is a complete full-stack online bookstore application featuring a responsive Bootstrap 5 storefront, RESTful JSON APIs, JWT authentication with role-based access control (`customer` and `admin`), transactional PostgreSQL order processing, reader reviews, an audio synopsis previewer, and an admin analytics & inventory console.

---

## Key Features

- **Responsive Storefront:** Live search (title, author, ISBN), category filtering, price/rating sorting, stock badges, and SVG fallback book covers.
- **Persistent Basket & Transactional Checkout:** Client-side cart synced to `localStorage`, validated checkout form, and atomic PostgreSQL transactions (`BEGIN ... FOR UPDATE ... COMMIT`) preventing overselling.
- **Multimedia & Reader Engagement:** Web Speech Synthesis audio synopsis preview and full customer Review CRUD (1–5 star ratings).
- **Security Hardening:** `bcryptjs` (12 salt rounds) password hashing, JWT Bearer authentication, `helmet` CSP & HTTP security headers, `cors` origin allowlisting, `express-rate-limit` brute-force protection, `express-validator` input validation, and 100% parameterized SQL queries (`$1, $2...`) preventing SQL injection.
- **Admin Dashboard:** KPI summary cards, HTML5 `<canvas>` category revenue bar chart, and full CRUD management for Books, Categories, and Order statuses.

---

## Project Structure

```text
├── docs/
│   ├── API_DOCUMENTATION.md      # REST endpoint specs & status codes
│   ├── ER_DIAGRAM.md             # Mermaid ER diagram & 3NF analysis
│   ├── INSTALLATION_GUIDE.md     # Local & Render cloud setup steps
│   └── USER_GUIDE.md             # Customer & Admin walkthroughs
├── public/
│   ├── css/styles.css            # Custom bookstore theme
│   ├── js/                       # Modular ES6 client scripts (api, store, auth, profile, admin)
│   ├── index.html                # Storefront catalog, cart & checkout
│   ├── login.html                # Sign-in page with demo account helpers
│   ├── register.html             # Validated customer registration
│   ├── profile.html              # Profile editing & order history
│   └── admin.html                # Admin CRUD & analytics dashboard
├── scripts/
│   └── initDb.js                 # Idempotent DB creation & seeding script
├── sql/
│   ├── schema.sql                # 6-table 3NF PostgreSQL DDL
│   └── seed.sql                  # Reference seed SQL statements
├── src/
│   ├── config/db.js              # PostgreSQL pool (DATABASE_URL / discrete env)
│   ├── middleware/               # auth.js, validate.js, errorHandler.js
│   ├── routes/                   # auth, users, categories, books, reviews, orders, admin
│   ├── app.js                    # Express app, Helmet, CORS, rate limiting
│   └── server.js                 # HTTP server & graceful shutdown
├── tests/
│   └── api.test.js               # 14 automated functional & security tests
├── .env.example                  # Environment variable template
├── render.yaml                   # Render Infrastructure-as-Code blueprint
└── package.json
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your PostgreSQL credentials and JWT_SECRET

# 3. Create & seed the PostgreSQL database
npm run db:init

# 4. Run automated tests
npm test

# 5. Start the server
npm start
# Visit http://localhost:3000
```

## Documentation Links
- [Technical Report (UDE5007CM)](docs/TECHNICAL_REPORT.md)
- [Viva, Live Demo & Screenshot Guide](docs/VIVA_AND_DEMO_GUIDE.md)
- [Entity-Relationship Diagram & 3NF Schema](docs/ER_DIAGRAM.md)
- [RESTful API Documentation](docs/API_DOCUMENTATION.md)
- [Installation & Cloud Deployment Guide](docs/INSTALLATION_GUIDE.md)
- [User & Admin Guide](docs/USER_GUIDE.md)
