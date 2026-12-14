# BookNest Database Schema & Entity-Relationship Diagram

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    categories ||--o{ books : "organizes"
    orders ||--|{ order_items : "contains"
    books ||--o{ order_items : "ordered_in"
    books ||--o{ reviews : "receives"

    users {
        serial id PK
        varchar(100) full_name
        varchar(150) email UK
        varchar(255) password_hash
        varchar(20) role
        varchar(30) phone
        text shipping_address
        timestamptz created_at
    }

    categories {
        serial id PK
        varchar(80) name UK
        varchar(90) slug UK
        text description
        timestamptz created_at
    }

    books {
        serial id PK
        integer category_id FK
        varchar(200) title
        varchar(150) author
        varchar(20) isbn UK
        text description
        numeric(10,2) price
        integer stock_quantity
        text image_url
        integer published_year
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        serial id PK
        integer user_id FK
        numeric(10,2) total_amount
        varchar(20) status
        text shipping_address
        varchar(40) payment_method
        timestamptz created_at
    }

    order_items {
        serial id PK
        integer order_id FK
        integer book_id FK
        integer quantity
        numeric(10,2) unit_price
    }

    reviews {
        serial id PK
        integer book_id FK
        integer user_id FK
        integer rating
        text comment
        timestamptz created_at
    }
```

## 2. Normalisation Analysis (3NF)

The database schema in `sql/schema.sql` satisfies **Third Normal Form (3NF)**:

1. **First Normal Form (1NF):** Every column holds atomic values (no repeating groups or comma-separated lists). Multi-book orders are decomposed into individual rows inside `order_items`.
2. **Second Normal Form (2NF):** Every table uses a single-column surrogate primary key (`id SERIAL PRIMARY KEY`). All non-key attributes depend on the full primary key. Composite uniqueness is enforced via `UNIQUE (order_id, book_id)` on `order_items` and `UNIQUE (book_id, user_id)` on `reviews`.
3. **Third Normal Form (3NF):** There are no transitive dependencies between non-key columns:
   - Category metadata (`name`, `slug`, `description`) is isolated in `categories` and referenced by `books.category_id`.
   - Customer profile details (`full_name`, `email`, `phone`) live solely in `users`, while `orders.shipping_address` captures the historical delivery snapshot chosen at checkout.
   - `order_items.unit_price` intentionally records the price at the moment of purchase so future catalog price changes on `books.price` never alter historical order receipts.

## 3. Integrity Constraints & Indexes

| Table | Primary Key | Foreign Keys & Delete Rules | Key Check / Unique Constraints |
| :--- | :--- | :--- | :--- |
| `users` | `id` | — | `email` UNIQUE, `role IN ('customer', 'admin')` |
| `categories` | `id` | — | `name` UNIQUE, `slug` UNIQUE |
| `books` | `id` | `category_id -> categories(id)` (`ON DELETE RESTRICT`) | `isbn` UNIQUE, `price >= 0`, `stock_quantity >= 0`, `published_year BETWEEN 1450 AND 2100` |
| `orders` | `id` | `user_id -> users(id)` (`ON DELETE CASCADE`) | `total_amount >= 0`, `status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')` |
| `order_items` | `id` | `order_id -> orders(id)` (`CASCADE`), `book_id -> books(id)` (`RESTRICT`) | `quantity > 0`, `unit_price >= 0`, `UNIQUE (order_id, book_id)` |
| `reviews` | `id` | `book_id -> books(id)` (`CASCADE`), `user_id -> users(id)` (`CASCADE`) | `rating BETWEEN 1 AND 5`, `UNIQUE (book_id, user_id)` |

**Performance Indexes:** `idx_books_category_id`, `idx_books_title`, `idx_orders_user_id`, `idx_order_items_order_id`, and `idx_reviews_book_id`.
