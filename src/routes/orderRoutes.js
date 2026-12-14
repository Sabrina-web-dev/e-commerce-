const express = require('express');
const { body, param } = require('express-validator');
const { pool, query } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

const VALID_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const VALID_PAYMENT_METHODS = ['card_simulated', 'paypal_simulated', 'cash_on_delivery'];

async function attachOrderItems(orders) {
    if (orders.length === 0) {
        return [];
    }
    const orderIds = orders.map((o) => o.id);
    const itemsRes = await query(
        `SELECT oi.id,
                oi.order_id,
                oi.book_id,
                b.title,
                b.author,
                b.isbn,
                b.image_url,
                oi.quantity,
                oi.unit_price::float AS unit_price
         FROM order_items oi
         JOIN books b ON b.id = oi.book_id
         WHERE oi.order_id = ANY($1::int[])
         ORDER BY oi.id ASC`,
        [orderIds]
    );

    const itemsByOrder = new Map();
    for (const item of itemsRes.rows) {
        if (!itemsByOrder.has(item.order_id)) {
            itemsByOrder.set(item.order_id, []);
        }
        itemsByOrder.get(item.order_id).push(item);
    }

    return orders.map((order) => ({
        ...order,
        total_amount: Number(order.total_amount),
        items: itemsByOrder.get(order.id) || []
    }));
}

router.use(authenticateToken);

router.post(
    '/',
    [
        body('shippingAddress')
            .trim()
            .isLength({ min: 5, max: 500 })
            .withMessage('Shipping address must be between 5 and 500 characters.'),
        body('paymentMethod')
            .isIn(VALID_PAYMENT_METHODS)
            .withMessage('Invalid payment method selected.'),
        body('items')
            .isArray({ min: 1 })
            .withMessage('Order must contain at least one book.'),
        body('items.*.bookId')
            .isInt({ min: 1 })
            .withMessage('Each order item must specify a valid bookId.'),
        body('items.*.quantity')
            .isInt({ min: 1, max: 100 })
            .withMessage('Each item quantity must be between 1 and 100.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        const client = await pool.connect();
        try {
            const { shippingAddress, paymentMethod, items } = req.body;

            // Merge duplicate bookId entries cleanly
            const aggregatedMap = new Map();
            for (const item of items) {
                const bookId = Number(item.bookId);
                const qty = Number(item.quantity);
                aggregatedMap.set(bookId, (aggregatedMap.get(bookId) || 0) + qty);
            }

            await client.query('BEGIN');

            let totalAmount = 0;
            const resolvedItems = [];

            for (const [bookId, quantity] of aggregatedMap.entries()) {
                const bookRes = await client.query(
                    'SELECT id, title, price, stock_quantity FROM books WHERE id = $1 FOR UPDATE',
                    [bookId]
                );

                if (bookRes.rowCount === 0) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: `Book with ID ${bookId} was not found.` });
                }

                const book = bookRes.rows[0];
                if (book.stock_quantity < quantity) {
                    await client.query('ROLLBACK');
                    return res.status(400).json({
                        error: `Insufficient stock for "${book.title}". Available: ${book.stock_quantity}, requested: ${quantity}.`
                    });
                }

                const unitPrice = Number(book.price);
                totalAmount += unitPrice * quantity;
                resolvedItems.push({
                    bookId: book.id,
                    title: book.title,
                    quantity,
                    unitPrice
                });
            }

            const orderRes = await client.query(
                `INSERT INTO orders (user_id, total_amount, status, shipping_address, payment_method)
                 VALUES ($1, $2, 'pending', $3, $4)
                 RETURNING id, user_id, total_amount::float AS total_amount, status, shipping_address, payment_method, created_at`,
                [req.user.id, totalAmount.toFixed(2), shippingAddress, paymentMethod]
            );

            const order = orderRes.rows[0];

            for (const item of resolvedItems) {
                await client.query(
                    `INSERT INTO order_items (order_id, book_id, quantity, unit_price)
                     VALUES ($1, $2, $3, $4)`,
                    [order.id, item.bookId, item.quantity, item.unitPrice.toFixed(2)]
                );
                await client.query(
                    'UPDATE books SET stock_quantity = stock_quantity - $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                    [item.quantity, item.bookId]
                );
            }

            await client.query('COMMIT');

            return res.status(201).json({
                message: 'Order placed successfully.',
                order: {
                    ...order,
                    items: resolvedItems
                }
            });
        } catch (err) {
            await client.query('ROLLBACK');
            return next(err);
        } finally {
            client.release();
        }
    }
);

router.get('/my', async (req, res, next) => {
    try {
        const ordersRes = await query(
            `SELECT id,
                    user_id,
                    total_amount::float AS total_amount,
                    status,
                    shipping_address,
                    payment_method,
                    created_at
             FROM orders
             WHERE user_id = $1
             ORDER BY created_at DESC, id DESC`,
            [req.user.id]
        );

        const orders = await attachOrderItems(ordersRes.rows);
        return res.status(200).json({ orders });
    } catch (err) {
        return next(err);
    }
});

router.patch(
    '/:id/cancel',
    [param('id').isInt({ min: 1 }).withMessage('Invalid order ID.')],
    handleValidationErrors,
    async (req, res, next) => {
        const client = await pool.connect();
        try {
            const orderId = Number(req.params.id);
            await client.query('BEGIN');

            const orderRes = await client.query(
                'SELECT id, user_id, status FROM orders WHERE id = $1 FOR UPDATE',
                [orderId]
            );

            if (orderRes.rowCount === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({ error: 'Order not found.' });
            }

            const order = orderRes.rows[0];
            if (order.user_id !== req.user.id && req.user.role !== 'admin') {
                await client.query('ROLLBACK');
                return res.status(403).json({ error: 'You do not have permission to cancel this order.' });
            }

            if (order.status !== 'pending') {
                await client.query('ROLLBACK');
                return res.status(400).json({
                    error: `Only pending orders can be cancelled. Current status: ${order.status}.`
                });
            }

            const itemsRes = await client.query(
                'SELECT book_id, quantity FROM order_items WHERE order_id = $1',
                [orderId]
            );

            for (const item of itemsRes.rows) {
                await client.query(
                    'UPDATE books SET stock_quantity = stock_quantity + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                    [item.quantity, item.book_id]
                );
            }

            const updatedRes = await client.query(
                `UPDATE orders
                 SET status = 'cancelled'
                 WHERE id = $1
                 RETURNING id, user_id, total_amount::float AS total_amount, status, shipping_address, payment_method, created_at`,
                [orderId]
            );

            await client.query('COMMIT');
            return res.status(200).json({
                message: 'Order cancelled and stock restored.',
                order: updatedRes.rows[0]
            });
        } catch (err) {
            await client.query('ROLLBACK');
            return next(err);
        } finally {
            client.release();
        }
    }
);

router.get('/', requireAdmin, async (_req, res, next) => {
    try {
        const ordersRes = await query(
            `SELECT o.id,
                    o.user_id,
                    u.full_name AS customer_name,
                    u.email AS customer_email,
                    o.total_amount::float AS total_amount,
                    o.status,
                    o.shipping_address,
                    o.payment_method,
                    o.created_at
             FROM orders o
             JOIN users u ON u.id = o.user_id
             ORDER BY o.created_at DESC, o.id DESC`
        );

        const orders = await attachOrderItems(ordersRes.rows);
        return res.status(200).json({ orders });
    } catch (err) {
        return next(err);
    }
});

router.patch(
    '/:id/status',
    requireAdmin,
    [
        param('id').isInt({ min: 1 }).withMessage('Invalid order ID.'),
        body('status')
            .isIn(VALID_STATUSES)
            .withMessage(`Status must be one of: ${VALID_STATUSES.join(', ')}.`)
    ],
    handleValidationErrors,
    async (req, res, next) => {
        const client = await pool.connect();
        try {
            const orderId = Number(req.params.id);
            const { status: newStatus } = req.body;

            await client.query('BEGIN');

            const orderRes = await client.query(
                'SELECT id, status FROM orders WHERE id = $1 FOR UPDATE',
                [orderId]
            );
            if (orderRes.rowCount === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({ error: 'Order not found.' });
            }

            const prevStatus = orderRes.rows[0].status;
            if (prevStatus !== 'cancelled' && newStatus === 'cancelled') {
                const itemsRes = await client.query(
                    'SELECT book_id, quantity FROM order_items WHERE order_id = $1',
                    [orderId]
                );
                for (const item of itemsRes.rows) {
                    await client.query(
                        'UPDATE books SET stock_quantity = stock_quantity + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                        [item.quantity, item.book_id]
                    );
                }
            }

            const updatedRes = await client.query(
                `UPDATE orders
                 SET status = $1
                 WHERE id = $2
                 RETURNING id, user_id, total_amount::float AS total_amount, status, shipping_address, payment_method, created_at`,
                [newStatus, orderId]
            );

            await client.query('COMMIT');
            return res.status(200).json({
                message: 'Order status updated successfully.',
                order: updatedRes.rows[0]
            });
        } catch (err) {
            await client.query('ROLLBACK');
            return next(err);
        } finally {
            client.release();
        }
    }
);

module.exports = router;
