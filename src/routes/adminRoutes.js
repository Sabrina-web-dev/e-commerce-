const express = require('express');
const { query } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

router.get('/stats', async (_req, res, next) => {
    try {
        const [summaryRes, categoryRes] = await Promise.all([
            query(`
                SELECT
                    (SELECT COALESCE(SUM(total_amount), 0)::float FROM orders WHERE status <> 'cancelled') AS total_revenue,
                    (SELECT COUNT(*)::int FROM orders) AS total_orders,
                    (SELECT COUNT(*)::int FROM books) AS total_books,
                    (SELECT COUNT(*)::int FROM users WHERE role = 'customer') AS total_customers,
                    (SELECT COUNT(*)::int FROM books WHERE stock_quantity <= 5) AS low_stock_books
            `),
            query(`
                SELECT
                    c.id,
                    c.name,
                    COUNT(DISTINCT b.id)::int AS book_count,
                    COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity ELSE 0 END), 0)::int AS units_sold,
                    COALESCE(SUM(CASE WHEN o.status <> 'cancelled' THEN oi.quantity * oi.unit_price ELSE 0 END), 0)::float AS category_revenue
                FROM categories c
                LEFT JOIN books b ON b.category_id = c.id
                LEFT JOIN order_items oi ON oi.book_id = b.id
                LEFT JOIN orders o ON o.id = oi.order_id
                GROUP BY c.id
                ORDER BY category_revenue DESC, c.name ASC
            `)
        ]);

        const row = summaryRes.rows[0];
        return res.status(200).json({
            summary: {
                totalRevenue: Number(row.total_revenue),
                totalOrders: row.total_orders,
                totalBooks: row.total_books,
                totalCustomers: row.total_customers,
                lowStockBooks: row.low_stock_books
            },
            categoryBreakdown: categoryRes.rows
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;
