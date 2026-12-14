# BookNest User Guide

## Demo Credentials
For quick testing and live demonstration, the seeded database provides two pre-configured accounts (accessible via the quick-fill buttons on `/login.html`):

| Role | Email | Password |
| :--- | :--- | :--- |
| **Customer** | `customer@booknest.co.uk` | `Customer@1234` |
| **Administrator** | `admin@booknest.co.uk` | `Admin@1234` |

---

## 1. Customer Workflows

### Browsing & Searching the Catalog (`/index.html`)
- Use the **Search Books** input to filter live by title, author, or ISBN.
- Narrow down results by selecting a **Category** or toggling **In Stock Only**.
- Reorder results using **Sort By** (*Newest Arrivals*, *Price: Low to High*, *Price: High to Low*, *Top Rated*, or *Title A–Z*).

### Book Details, Audio Preview & Reviews
1. Click **Details** on any book card to open the detail modal.
2. Click **Listen to Audio Preview** to hear the book's title, author, and synopsis read aloud via browser Speech Synthesis.
3. Logged-in customers can submit a **1–5 star rating** and written review, and edit or delete their own reviews.

### Shopping Basket & Checkout
1. Click **Add** on any in-stock book to add it to your persistent **Basket** (top-right button).
2. Open the Basket drawer to increase/decrease item quantities (automatically capped at available stock) or remove items.
3. Click **Proceed to Checkout**, enter or confirm your **Shipping Address**, choose a simulated payment method (*Card*, *PayPal*, or *Cash on Delivery*), and click **Place Order**.
4. Book stock updates automatically in PostgreSQL upon order confirmation.

### Profile & Order History (`/profile.html`)
- Update your **Full Name**, **Phone**, and **Default Shipping Address**.
- Change your account password securely (requires verifying your current password).
- View your full **Order History** with itemized totals and status badges. Orders still in `pending` status include a **Cancel Order** button that cancels the order and restores book inventory.

---

## 2. Administrator Workflows (`/admin.html`)

When signed in as an administrator, click **Admin Dashboard** in the top navigation bar:

1. **KPIs & Category Analytics Chart:** View total non-cancelled revenue, total orders, catalog size, low-stock alerts (`stock <= 5`), and a visual bar chart of revenue per category.
2. **Books Management (Full CRUD):**
   - Click **Add New Book** to publish a new title with ISBN, category, price, stock, and cover image URL.
   - Click **Edit** on any book row to update pricing, stock, or metadata.
   - Click **Delete** to remove an un-ordered book from the catalog.
3. **Categories Management (Full CRUD):** Create, edit, or delete book categories (categories with assigned books are protected against accidental deletion).
4. **Orders Management:** Inspect all customer orders and update their fulfillment status (`pending`, `processing`, `shipped`, `delivered`, `cancelled`) via the status dropdown.
