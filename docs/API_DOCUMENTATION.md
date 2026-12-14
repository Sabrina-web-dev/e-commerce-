# BookNest RESTful API Documentation

- **Base URL (Local):** `http://localhost:3000/api`
- **Content-Type:** `application/json`
- **Authentication:** JSON Web Token (`Authorization: Bearer <token>`)

## Standard Error Format

All validation and runtime errors return JSON:

```json
{
  "error": "Validation failed",
  "details": [
    { "field": "email", "message": "Please provide a valid email address." }
  ]
}
```

### HTTP Status Codes Used
- `200 OK` — Successful read, update, or delete
- `201 Created` — Resource created (`register`, `POST /books`, `POST /categories`, `POST /orders`, `POST /reviews`)
- `400 Bad Request` — Validation failure, insufficient stock, or invalid state transition
- `401 Unauthorized` — Missing, invalid, or expired JWT / wrong credentials
- `403 Forbidden` — Authenticated user lacks required role (`admin`) or resource ownership
- `404 Not Found` — Requested entity or route does not exist
- `409 Conflict` — Duplicate email/ISBN/slug or foreign-key conflict preventing unsafe delete
- `429 Too Many Requests` — Rate limit exceeded (`express-rate-limit`)

---

## 1. Health Check

### `GET /api/health`
Public endpoint confirming API availability and PostgreSQL connectivity.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "BookNest Online Bookstore API",
  "timestamp": "2026-12-15T10:00:00.000Z",
  "environment": "development",
  "database": "connected"
}
```

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/register`
Creates a new customer account (`role: "customer"`) and returns a signed JWT.

**Request Body:**
```json
{
  "fullName": "Sabrina Karimova",
  "email": "sabrina@example.com",
  "password": "Password123",
  "phone": "+44 7700 900123",
  "shippingAddress": "24 Gosford Street, Coventry CV1 5DL"
}
```

**Response `201 Created`:**
```json
{
  "message": "Registration successful.",
  "token": "<jwt-token>",
  "user": {
    "id": 3,
    "fullName": "Sabrina Karimova",
    "email": "sabrina@example.com",
    "role": "customer",
    "phone": "+44 7700 900123",
    "shippingAddress": "24 Gosford Street, Coventry CV1 5DL",
    "createdAt": "2026-12-15T10:05:00.000Z"
  }
}
```

### `POST /api/auth/login`
Authenticates an existing user using `bcryptjs` password verification and issues a JWT.

**Request Body:**
```json
{
  "email": "customer@booknest.co.uk",
  "password": "Customer@1234"
}
```
- **Success:** `200 OK` with `{ message, token, user }`.
- **Failure:** `401 Unauthorized` with `{ "error": "Invalid email or password." }`.

---

## 3. User Profile (`/api/users`) — *Authenticated*

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/users/profile` | Returns logged-in user's profile, `orderCount`, and `reviewCount` (`200`) |
| `PUT` | `/api/users/profile` | Updates `fullName`, `phone`, and `shippingAddress` (`200`) |
| `PUT` | `/api/users/password` | Verifies `currentPassword` (`401` if invalid) and sets hashed `newPassword` (`200`) |

---

## 4. Categories (`/api/categories`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Public | Lists all categories with `book_count` (`200`) |
| `POST` | `/api/categories` | Admin | Creates category (`name`, optional `slug`, `description`) (`201` / `409`) |
| `PUT` | `/api/categories/:id` | Admin | Updates category details (`200` / `404` / `409`) |
| `DELETE` | `/api/categories/:id` | Admin | Deletes empty category (`200`, or `409` if books exist) |

---

## 5. Books (`/api/books`)

### `GET /api/books`
Public catalog query supporting:
- `search` — Case-insensitive match across `title`, `author`, and `isbn`
- `category` — Category ID or slug (e.g., `software-engineering`)
- `minPrice`, `maxPrice` — Numeric price bounds
- `inStock=true` — Filters to `stock_quantity > 0`
- `sort` — `newest` (default), `price_asc`, `price_desc`, `rating`, `title`

### `GET /api/books/:id`
Returns single book details with `avg_rating`, `review_count`, and nested `reviews[]` (`200` or `404`).

### `POST /api/books` *(Admin Only)*
Creates a new book (`title`, `author`, `isbn`, `categoryId`, `description`, `price`, `stockQuantity`, optional `publishedYear`, `imageUrl`). Returns `201` or `409` on duplicate ISBN.

### `PUT /api/books/:id` *(Admin Only)*
Updates all editable book attributes and refreshes `updated_at` (`200` or `404`).

### `DELETE /api/books/:id` *(Admin Only)*
Deletes an un-ordered book (`200`), or returns `409 Conflict` if referenced by `order_items`.

### `POST /api/books/:id/reviews` *(Authenticated)*
Submits a rating (`1–5`) and `comment` (`5–1000` chars). Enforces one review per user per book (`409` on duplicate).

---

## 6. Reviews (`/api/reviews`) — *Authenticated*

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `PUT` | `/api/reviews/:id` | Author only | Updates `rating` and `comment` (`200`, `403` if not owner) |
| `DELETE` | `/api/reviews/:id` | Author or Admin | Deletes review (`200`, `403` otherwise) |

---

## 7. Orders (`/api/orders`) — *Authenticated*

### `POST /api/orders`
Places an order inside a PostgreSQL transaction (`BEGIN ... FOR UPDATE ... COMMIT`):
1. Locks target `books` rows and verifies sufficient `stock_quantity` (`400` + `ROLLBACK` if insufficient).
2. Computes `total_amount` server-side from database `books.price`.
3. Inserts `orders` and `order_items` rows and decrements `books.stock_quantity`.

**Request Body:**
```json
{
  "shippingAddress": "24 Gosford Street, Coventry CV1 5DL, UK",
  "paymentMethod": "card_simulated",
  "items": [
    { "bookId": 1, "quantity": 2 }
  ]
}
```

### `GET /api/orders/my`
Returns the authenticated customer's orders with nested `items[]` (`200`).

### `PATCH /api/orders/:id/cancel`
Cancels an order if `status === 'pending'` and restores `books.stock_quantity` transactionally (`200`, or `400` if already processing/shipped/delivered).

### `GET /api/orders` *(Admin Only)*
Returns all customer orders joined with customer name and email (`200`).

### `PATCH /api/orders/:id/status` *(Admin Only)*
Updates order status (`pending`, `processing`, `shipped`, `delivered`, `cancelled`). Restores stock if transitioning into `cancelled`.

---

## 8. Admin Analytics (`/api/admin/stats`) — *Admin Only*
Returns KPI summary (`totalRevenue`, `totalOrders`, `totalBooks`, `totalCustomers`, `lowStockBooks`) and `categoryBreakdown[]` for the dashboard chart (`200`).
