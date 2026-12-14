const express = require('express');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { authenticateToken } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(authenticateToken);

router.get('/profile', async (req, res, next) => {
    try {
        const result = await query(
            `SELECT u.id,
                    u.full_name,
                    u.email,
                    u.role,
                    u.phone,
                    u.shipping_address,
                    u.created_at,
                    (SELECT COUNT(*)::int FROM orders o WHERE o.user_id = u.id) AS order_count,
                    (SELECT COUNT(*)::int FROM reviews r WHERE r.user_id = u.id) AS review_count
             FROM users u
             WHERE u.id = $1`,
            [req.user.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'User profile not found.' });
        }

        const u = result.rows[0];
        return res.status(200).json({
            user: {
                id: u.id,
                fullName: u.full_name,
                email: u.email,
                role: u.role,
                phone: u.phone,
                shippingAddress: u.shipping_address,
                createdAt: u.created_at,
                orderCount: u.order_count,
                reviewCount: u.review_count
            }
        });
    } catch (err) {
        return next(err);
    }
});

router.put(
    '/profile',
    [
        body('fullName')
            .trim()
            .isLength({ min: 2, max: 100 })
            .withMessage('Full name must be between 2 and 100 characters.'),
        body('phone')
            .optional({ values: 'null' })
            .trim()
            .isLength({ max: 30 })
            .withMessage('Phone number must not exceed 30 characters.'),
        body('shippingAddress')
            .optional({ values: 'null' })
            .trim()
            .isLength({ max: 500 })
            .withMessage('Shipping address must not exceed 500 characters.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { fullName, phone = null, shippingAddress = null } = req.body;
            const result = await query(
                `UPDATE users
                 SET full_name = $1, phone = $2, shipping_address = $3
                 WHERE id = $4
                 RETURNING id, full_name, email, role, phone, shipping_address, created_at`,
                [fullName, phone || null, shippingAddress || null, req.user.id]
            );

            if (result.rowCount === 0) {
                return res.status(404).json({ error: 'User profile not found.' });
            }

            const u = result.rows[0];
            return res.status(200).json({
                message: 'Profile updated successfully.',
                user: {
                    id: u.id,
                    fullName: u.full_name,
                    email: u.email,
                    role: u.role,
                    phone: u.phone,
                    shippingAddress: u.shipping_address,
                    createdAt: u.created_at
                }
            });
        } catch (err) {
            return next(err);
        }
    }
);

router.put(
    '/password',
    [
        body('currentPassword')
            .notEmpty()
            .withMessage('Current password is required.'),
        body('newPassword')
            .isLength({ min: 8, max: 100 })
            .withMessage('New password must be at least 8 characters long.')
            .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
            .withMessage('New password must contain at least one letter and one number.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { currentPassword, newPassword } = req.body;
            const userRes = await query('SELECT id, password_hash FROM users WHERE id = $1', [req.user.id]);
            if (userRes.rowCount === 0) {
                return res.status(404).json({ error: 'User not found.' });
            }

            const valid = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
            if (!valid) {
                return res.status(401).json({ error: 'Current password is incorrect.' });
            }

            const newHash = await bcrypt.hash(newPassword, 12);
            await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);

            return res.status(200).json({ message: 'Password updated successfully.' });
        } catch (err) {
            return next(err);
        }
    }
);

module.exports = router;
