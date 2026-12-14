# Technical Report: BookNest Full-Stack Online Bookstore

- **Module:** Web Development (`UDE5007CM`)
- **Assessment:** Coursework (Applied Core Assessment)
- **Live Application URL:** https://booknest-ecommerce.onrender.com
- **GitHub Repository:** https://github.com/Sabrina-web-dev/e-commerce-

---

## 1. Introduction and problem definition

Independent and academic bookstores frequently rely on fragmented workflows—static spreadsheets for stock tracking, manual order confirmations, and non-responsive legacy storefronts—which creates friction for customers and inventory discrepancies for administrators. BookNest was designed and implemented to solve this problem through a cohesive, full-stack e-commerce web application tailored for browsing, reviewing, and purchasing books online.

The system serves two distinct user groups. **Customers** require an accessible, mobile-friendly catalogue with live keyword search, genre filtering, price and rating sorting, transparent stock indicators, verified reader reviews, an audio synopsis preview, a persistent shopping basket, and a self-service profile to manage delivery details or cancel pending orders. **Administrators** require role-restricted inventory management to create, update, and remove books or categories, inspect sales analytics, and progress order fulfilment statuses safely.

The delivered scope encompasses a responsive Bootstrap 5 and modular ES6 JavaScript frontend (`public/`), a RESTful Node.js and Express backend (`src/`), a Third Normal Form (3NF) PostgreSQL database (`sql/schema.sql`), automated functional and security tests (`tests/api.test.js`), and a production deployment on Render (`render.yaml`) backed by managed PostgreSQL over HTTPS. Payment processing is intentionally simulated (`card_simulated`, `paypal_simulated`, `cash_on_delivery`) to demonstrate transactional checkout integrity without storing regulated cardholder data.

---

## 2. Networking, web protocols and client–server communication [LO1]

BookNest adopts a two-tier client–server architecture decoupled across presentation and persistence boundaries. The **client tier** executes inside the browser, rendering Bootstrap 5 views and executing modular ES6 scripts (`public/js/api.js`, `store.js`, `auth.js`, `profile.js`, `admin.js`) via the Fetch API. The **server tier** runs inside Node.js on Render (`src/server.js`), exposing stateless RESTful endpoints under `/api/*` and querying managed PostgreSQL over TCP/TLS.

Communication follows the **HTTP request–response cycle** using JSON payloads. Two core endpoints illustrate this flow:

1. **Authentication (`POST /api/auth/login`):** Submitting credentials on `login.html` sends `POST` to `https://booknest-ecommerce.onrender.com/api/auth/login` with `Content-Type: application/json` and body `{"email":"customer@booknest.co.uk","password":"..."}`. After verifying the password hash via `bcryptjs.compare()`, Express returns **`200 OK`** (`Content-Type: application/json; charset=utf-8`) with `{ message, token, user }`. Invalid credentials return **`401 Unauthorized`** (`{"error":"Invalid email or password."}`), while malformed inputs return **`400 Bad Request`**.
2. **Transactional Checkout (`POST /api/orders`):** Placing an order sends `POST /api/orders` with headers `Content-Type: application/json` and `Authorization: Bearer <JWT>` alongside `{"shippingAddress":"...","paymentMethod":"card_simulated","items":[{"bookId":1,"quantity":2}]}`. On success, Express commits the PostgreSQL transaction and returns **`201 Created`**. Missing or expired tokens return **`401 Unauthorized`**, while insufficient stock rolls back the transaction and returns **`400 Bad Request`**.

Because HTTP is **stateless**, the server keeps no in-memory session state. Continuity is maintained using **JSON Web Tokens (JWT)** (RFC 7519): `authRoutes.js` signs `{ id, email, role, fullName }` with HMAC-SHA256 (`JWT_SECRET`, `24h` expiry). The frontend stores the token in `localStorage` and attaches `Authorization: Bearer <token>` on protected requests so `authenticateToken` (`src/middleware/auth.js`) reconstructs `req.user` per request.

Reaching the deployed service relies on **DNS, ports, and Same-Origin boundaries**. DNS resolves `booknest-ecommerce.onrender.com` to Render's Cloudflare edge on **port 443** (HTTPS). Render's proxy terminates TLS and forwards HTTP internally to Node.js on **port 10000**. **HTTPS/TLS** encrypts credentials, tokens, and addresses in transit, reinforced by `Strict-Transport-Security: max-age=31536000; includeSubDomains`. Because static assets and `/api/*` share one origin (`https://booknest-ecommerce.onrender.com`), browser requests are same-origin; cross-origin requests are governed in `src/app.js` by `cors` against `CORS_ORIGIN`, permitting `GET, POST, PUT, PATCH, DELETE, OPTIONS` and rejecting unlisted browser origins with **`403 Forbidden`**.

> **[INSERT SCREENSHOT 1 HERE — Annotated Chrome DevTools Network capture of `POST /api/auth/login` on `https://booknest-ecommerce.onrender.com` showing Request URL, Method, Status `200`, Request Headers, and JSON Response]**

> **[INSERT SCREENSHOT 2 HERE — Annotated Chrome DevTools Network capture of `POST /api/orders` or `GET /api/books` showing `Authorization: Bearer` header, HTTPS padlock, and response headers]**

---

## 3. Web server environment, configuration and hardening [LO2]

In production on Render, BookNest is orchestrated declaratively via `render.yaml` (`Infrastructure-as-Code`). During deployment, Render executes the build command `npm install && npm run db:init`, which installs pinned production dependencies and runs `scripts/initDb.js` to ensure the PostgreSQL schema and seed records exist. The web server then launches via `npm start` (`node src/server.js`) inside Render's Node.js runtime (`>=18.0.0`, running Node v26.15.0 on Render). On start-up, `src/server.js` executes a connectivity probe (`SELECT 1`) against PostgreSQL before binding the HTTP listener to `process.env.PORT` (assigned dynamically as `10000` by Render) and registers `SIGTERM` and `SIGINT` handlers to close active HTTP sockets and drain the database pool gracefully during zero-downtime redeploys.

Sensitive configuration—specifically `DATABASE_URL`, `DB_PASSWORD`, and `JWT_SECRET`—is completely excluded from version control. Locally, secrets reside in `.env`, which is ignored via `.gitignore` (verified with `git check-ignore`), while `.env.example` documents non-sensitive key names only. In production, Render injects `DATABASE_URL` directly from the linked `booknest-postgres` instance and auto-generates a cryptographic `JWT_SECRET`, ensuring zero secrets exist in the GitHub repository.

Incoming HTTPS traffic undergoes **TLS termination** at Render's Cloudflare reverse proxy before routing to the internal Express process. Crucially, `src/app.js` configures `app.set('trust proxy', 1)` so Express reads the `X-Forwarded-For` and `X-Forwarded-Proto` headers accurately—without this setting, rate limiters would treat the reverse proxy's IP as a single shared client. Database connectivity in `src/config/db.js` uses a bounded `pg.Pool` (`max: 10`, `idleTimeoutMillis: 30000`) configured with `ssl: { rejectUnauthorized: false }` when `DB_SSL=true`, encrypting all traffic between the Node.js application and managed PostgreSQL.

At the server layer, four hardening controls operate in `src/app.js` and `src/middleware/`:
- **HTTP Security Headers (`helmet`):** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, HSTS, and a strict `Content-Security-Policy` (`script-src 'self' https://cdn.jsdelivr.net`, `script-src-attr 'none'`, `object-src 'none'`, `frame-ancestors 'none'`) blocking inline scripts to mitigate XSS and clickjacking.
- **CORS Allowlisting (`cors`):** Restricts cross-origin access to origins listed in `CORS_ORIGIN`.
- **Payload Limits:** Caps JSON and form bodies at `100kb` (`express.json({ limit: '100kb' })`) against oversized payload abuse.
- **Rate Limiting (`express-rate-limit`):** Caps `/api` at `300` requests per 15 minutes and `/api/auth` at `25` requests per 15 minutes to deter brute-force attacks, exposing standard `RateLimit-Limit` headers.

Deploying on a **self-managed Linux VPS** (e.g., Ubuntu on AWS EC2) would require manually configuring equivalent layers: installing **PM2** (`pm2 start src/server.js`) for process management; configuring **Nginx** as a reverse proxy (`proxy_pass`, `X-Forwarded-For`, `client_max_body_size 100k`); managing **Certbot / Let's Encrypt** TLS certificates; and enabling **UFW** firewall rules to allow only ports `22`, `80`, and `443` while blocking direct access to ports `3000` and `5432`. Render PaaS was chosen because it automates TLS renewal, OS patching, process restarts, and managed PostgreSQL backups while retaining full Express-level hardening.

> **[INSERT SCREENSHOT 3 HERE — Render Dashboard showing `booknest-ecommerce` live build/deploy logs, `https://booknest-ecommerce.onrender.com`, and Environment Variables configuration]**

---

## 4. Database design and implementation [LO4]

Persistence is implemented using PostgreSQL 17 with a relational schema (`sql/schema.sql`) normalised to **Third Normal Form (3NF)** across six interrelated tables: `users`, `categories`, `books`, `orders`, `order_items`, and `reviews` (illustrated in `docs/ER_DIAGRAM.md`).

Each table uses a surrogate primary key (`SERIAL PRIMARY KEY`), eliminating partial dependencies (2NF) and isolating non-key attributes into dedicated entities to eliminate transitive dependencies (3NF). Referential integrity is enforced through foreign keys with deliberate deletion semantics: `books.category_id` references `categories(id)` with `ON DELETE RESTRICT` to prevent orphan catalogue items, while `order_items.book_id` uses `ON DELETE RESTRICT` so historical purchase records remain auditable. Conversely, `order_items.order_id` and `reviews.book_id` cascade on delete (`ON DELETE CASCADE`). Furthermore, `order_items.unit_price` stores a point-in-time price snapshot at purchase so subsequent price updates on `books.price` never retroactively corrupt past order totals. Domain integrity is enforced via `UNIQUE` constraints (`users.email`, `books.isbn`, `categories.slug`, `UNIQUE(order_id, book_id)`, `UNIQUE(book_id, user_id)`) and `CHECK` constraints (`price >= 0`, `stock_quantity >= 0`, `rating BETWEEN 1 AND 5`, valid role and order status enumerations). Five indexes (`idx_books_category_id`, `idx_books_title`, `idx_orders_user_id`, `idx_order_items_order_id`, `idx_reviews_book_id`) accelerate frequent joins and catalogue lookups.

All CRUD operations execute via the `pg` driver using asynchronous queries. Multi-step mutations—specifically order placement (`POST /api/orders`) and order cancellation (`PATCH /api/orders/:id/cancel`)—run inside explicit ACID transactions (`BEGIN ... COMMIT / ROLLBACK`) with row-level pessimistic locking (`SELECT ... FOR UPDATE` on `books` and `orders`). This guarantees that concurrent checkouts cannot oversell stock and that cancelled pending orders atomically restore `stock_quantity`. Every SQL statement across `src/routes/` uses **parameterized queries** (`$1, $2, ...`), separating SQL syntax from user-supplied values at the PostgreSQL wire protocol level and completely neutralising SQL injection payloads—including dynamic catalogue searches via `ILIKE $n`.

> **[INSERT SCREENSHOT 4 HERE — BookNest Entity-Relationship Diagram rendered from `docs/ER_DIAGRAM.md`]**

---

## 5. Application design and implementation [LO3, LO5]

The application separates concerns cleanly across a modular backend and a standards-based responsive frontend. On the backend, `src/app.js` wires global security middleware and mounts seven cohesive route modules (`authRoutes`, `userRoutes`, `categoryRoutes`, `bookRoutes`, `reviewRoutes`, `orderRoutes`, `adminRoutes`) alongside shared `auth`, `validate`, and `errorHandler` middleware. This layered structure isolates HTTP validation, authorisation, and SQL persistence cleanly.

On the frontend, **Bootstrap 5.3.3** and custom CSS variables (`public/css/styles.css`) establish a responsive, accessible editorial theme across four pages: the storefront (`index.html`), authentication views (`login.html`, `register.html`), customer profile (`profile.html`), and admin console (`admin.html`). Responsive CSS grid classes (`row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-4`) adapt the catalogue seamlessly from mobile viewports to widescreen desktops, while a Bootstrap `Offcanvas` drawer presents the shopping basket without page reloads.

Responsibility between **client-side** and **server-side** scripting is deliberately partitioned for usability and security:
- **Client-side ES6 modules** (`public/js/`) manage immediate UI interactivity: debounced live search (`250ms`), category/price/stock filtering, `localStorage` basket state, HTML5 Constraint Validation (`checkValidity()` with Bootstrap `.was-validated` feedback), and DOM XSS prevention through a dedicated `escapeHtml()` utility with zero inline `onclick` attributes.
- **Server-side Express routes** remain the sole authority for security and business rules: re-validating every input with `express-validator`, enforcing JWT authentication and admin RBAC, calculating `total_amount` strictly from authoritative database prices rather than trusting client basket totals, and verifying stock inside PostgreSQL transactions.

To satisfy multimedia and dynamic content requirements, the storefront integrates three interactive features: real book cover artwork retrieved via OpenLibrary ISBN URLs paired with a programmatic **SVG data-URI cover generator** (`generateFallbackCover()` in `public/js/api.js`) whenever an external cover fails to load; an interactive **"Listen to Audio Preview"** control in the book detail modal using the browser's **Web Speech Synthesis API** (`window.speechSynthesis`) to narrate book synopses; and a retina-scaled **HTML5 `<canvas>` bar chart** in `public/js/admin.js` dynamically plotting category revenue and book counts from `/api/admin/stats`.

---

## 6. Justification and critical evaluation of technical choices [LO5]

Technical decisions were evaluated against five explicit criteria: **security maturity**, **relational data integrity**, **development velocity**, **deployment cost/reliability**, and **maintainability**.

### (a) Backend Framework and Runtime: Node.js + Express vs. Python Flask
Node.js with Express (`v4.21.2`) was selected over Python **Flask** (`SQLAlchemy`). Because the frontend uses JavaScript, sharing JSON semantics and a single language across client and server eliminated context switching and simplified asynchronous I/O during concurrent database and API operations. Express's minimal, unopinionated middleware pipeline also made security layers (`helmet`, `cors`, `express-rate-limit`, `express-validator`) explicit and auditable for coursework inspection (Express, 2025). Flask remains equally capable, particularly for data-science integrations, but would have introduced a dual-language toolchain without functional advantage for a RESTful e-commerce API.

### (b) Database and Data-Access Layer: PostgreSQL + `pg` vs. MongoDB / Prisma ORM
**PostgreSQL** (`pg` driver with raw parameterized SQL) was chosen over **MongoDB** and over high-abstraction ORMs like **Prisma**. E-commerce inventory, multi-item orders, and relational reviews require strict ACID transactions, foreign-key constraints, and row-level locking (`FOR UPDATE`) to prevent race-condition overselling—guarantees native to relational databases (PostgreSQL Global Development Group, 2025). While MongoDB offers flexible document schemas, enforcing cross-collection consistency and atomic stock decrements adds unnecessary complexity. Using `node-postgres` (`pg`) directly rather than Prisma kept SQL behaviour transparent and avoided generated-client build overhead during cloud deployment, at the minor cost of writing explicit SQL strings.

### (c) Authentication Strategy: Stateless JWT vs. Server-Side Sessions
**Stateless JWT Bearer authentication** was selected over **server-side Express sessions** (`express-session` + `connect-pg-simple`). JWTs decouple authentication from server memory, scale cleanly across stateless platform instances, and align naturally with RESTful APIs inspected in developer tools or Postman (Jones, Bradley and Sakimura, 2015). Conversely, stateful cookies with `HttpOnly; Secure; SameSite=Strict` flags offer stronger protection against XSS token theft and trivial server-side revocation. JWT was favoured here for REST clarity and straightforward API testing, while mitigating XSS risks through strict Helmet CSP and HTML escaping.

### (d) Hosting Platform: Render PaaS vs. Self-Managed AWS EC2
**Render** (configured via `render.yaml`) was chosen over a self-managed **AWS EC2** instance. Render provides zero-cost managed HTTPS/TLS, automated Git-triggered builds, internal PostgreSQL provisioning, and straightforward environment secret management (Render, 2025). An EC2 VPS offers granular Nginx and OS control but introduces manual TLS renewal, firewall maintenance, and higher operational complexity for an individual project.

### Critical Evaluation
Overall, the delivered system achieves full end-to-end CRUD functionality, strong SQL injection and input-validation defences, and clean architectural separation. Three realistic limitations remain: (1) storing JWTs in `localStorage` exposes tokens if an XSS vulnerability were ever introduced—migrating to `HttpOnly` cookies with CSRF tokens would harden this further; (2) Render's free web service tier spins down after 15 minutes of inactivity, introducing a 30–50 second cold-start latency on the first request; and (3) payment is simulated without webhook verification from a real PSP such as Stripe. If rebuilding BookNest for commercial production, migrating authentication to `HttpOnly` refresh/access cookies, integrating Stripe Checkout webhooks, and adding server-side pagination for large catalogues would be top priorities.

---

## 7. Testing and results [LO5]

Testing combined automated integration tests (`tests/api.test.js` using `node:test` and `supertest`) with live smoke verification on `https://booknest-ecommerce.onrender.com`. The suite re-seeded PostgreSQL (`runInit()`) before running **14 functional, validation, and security cases** (`14 passed, 0 failed`):

| Category | Endpoints Tested | Verified Outcomes |
| :--- | :--- | :--- |
| **Health & Headers** | `GET /api/health` | `200 OK`, DB connected, `nosniff`, CSP, and `RateLimit-Limit` headers |
| **Auth & Validation** | `POST /api/auth/register`, `/login` | Invalid input (`400`), new customer (`201`), duplicate email (`409`), wrong password (`401`), admin (`200`) |
| **SQLi & Filtering** | `GET /api/books` | Search/category filtering; `' OR 1=1; DROP TABLE books; --` returned `200` with `0` rows and `12` books intact |
| **RBAC & Book CRUD** | `POST/PUT/DELETE /api/books` | `401` unauthenticated, `403` customer, `201`/`200` admin, `409` on ordered books |
| **Review CRUD** | `/books/:id/reviews`, `/reviews/:id` | Customer created (`201`), updated (`200`), and deleted (`200`) own review |
| **Order Transactions** | `POST /api/orders`, `PATCH /:id/cancel` | Order (`201`) decremented stock; over-stock (`400`) preserved stock; cancel (`200`) restored stock |

Two defects were resolved during development: moving inline prototype handlers into ES6 modules to satisfy Helmet's `script-src-attr 'none'` CSP, and adding `::float` casts in SQL so PostgreSQL `NUMERIC` columns serialise as JSON numbers rather than strings. Post-deployment verification of `https://booknest-ecommerce.onrender.com/api/health` confirmed `200 OK`, `environment: "production"`, `database: "connected"`, HSTS, and active rate-limit headers.

---

## 8. Conclusion, references and AI acknowledgement

BookNest successfully fulfils all functional, security, database, and deployment objectives defined for `UDE5007CM`. By integrating a responsive Bootstrap 5 storefront, a hardened Express RESTful API, a normalised 3NF PostgreSQL database with atomic stock transactions, and live cloud hosting over HTTPS, the project demonstrates end-to-end mastery of modern full-stack web engineering principles.

### References
- Express (2025) *Express 4.x API Reference and Security Best Practices*. Available at: https://expressjs.com/en/advanced/best-practice-security.html (Accessed: 15 December 2026).
- Helmet.js (2025) *Helmet Middleware Documentation*. Available at: https://helmetjs.github.io/ (Accessed: 15 December 2026).
- Jones, M., Bradley, J. and Sakimura, N. (2015) *RFC 7519: JSON Web Token (JWT)*. Internet Engineering Task Force (IETF). Available at: https://datatracker.ietf.org/doc/html/rfc7519 (Accessed: 15 December 2026).
- MDN Web Docs (2025) *Cross-Origin Resource Sharing (CORS) and Content Security Policy (CSP)*. Mozilla Foundation. Available at: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS (Accessed: 15 December 2026).
- OWASP Foundation (2025) *OWASP Top Ten Web Application Security Risks & SQL Injection Prevention Cheat Sheet*. Available at: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html (Accessed: 15 December 2026).
- PostgreSQL Global Development Group (2025) *PostgreSQL 17 Documentation: Transaction Isolation & Explicit Locking*. Available at: https://www.postgresql.org/docs/current/explicit-locking.html (Accessed: 15 December 2026).
- Render (2025) *Render Blueprints (`render.yaml`) and Managed PostgreSQL SSL Connections*. Available at: https://render.com/docs/infrastructure-as-code (Accessed: 15 December 2026).

### AI Acknowledgement (Assessment Category: Amber – AI Used to Assist)
In accordance with Coventry University's *Amber – AI Used to Assist* policy, an AI coding and writing assistant (Antigravity / Gemini) was used during this project to assist with architecture planning, debugging, boilerplate scaffolding suggestions, technical documentation structuring, and proofreading of grammar and clarity. All database schemas, REST API endpoints, security configurations, automated tests (`npm test`), cloud deployment steps, and report claims were independently reviewed, executed, tested, and verified by the student, who takes full responsibility for the accuracy, originality, and functionality of the submitted work.
