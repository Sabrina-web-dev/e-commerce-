const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { query } = require('../config/db');
const { getJwtSecret } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: user.role,
            fullName: user.full_name
        },
        getJwtSecret(),
        { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );
}

router.post(
    '/register',
    [
        body('fullName')
            .trim()
            .isLength({ min: 2, max: 100 })
            .withMessage('Full name must be between 2 and 100 characters.'),
        body('email')
            .trim()
            .isEmail()
            .withMessage('Please provide a valid email address.')
            .normalizeEmail(),
        body('password')
            .isLength({ min: 8, max: 100 })
            .withMessage('Password must be at least 8 characters long.')
            .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
            .withMessage('Password must contain at least one letter and one number.'),
        body('phone')
            .optional({ values: 'falsy' })
            .trim()
            .isLength({ max: 30 })
            .withMessage('Phone number must not exceed 30 characters.'),
        body('shippingAddress')
            .optional({ values: 'falsy' })
            .trim()
            .isLength({ max: 500 })
            .withMessage('Shipping address must not exceed 500 characters.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { fullName, email, password, phone = null, shippingAddress = null } = req.body;

            const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
            if (existing.rowCount > 0) {
                return res.status(409).json({ error: 'An account with this email already exists.' });
            }

            const passwordHash = await bcrypt.hash(password, 12);
            const result = await query(
                `INSERT INTO users (full_name, email, password_hash, role, phone, shipping_address)
                 VALUES ($1, $2, $3, 'customer', $4, $5)
                 RETURNING id, full_name, email, role, phone, shipping_address, created_at`,
                [fullName, email, passwordHash, phone, shippingAddress]
            );

            const user = result.rows[0];
            const token = signToken(user);

            return res.status(201).json({
                message: 'Registration successful.',
                token,
                user: {
                    id: user.id,
                    fullName: user.full_name,
                    email: user.email,
                    role: user.role,
                    phone: user.phone,
                    shippingAddress: user.shipping_address,
                    createdAt: user.created_at
                }
            });
        } catch (err) {
            return next(err);
        }
    }
);

router.post(
    '/login',
    [
        body('email')
            .trim()
            .isEmail()
            .withMessage('Please provide a valid email address.')
            .normalizeEmail(),
        body('password')
            .notEmpty()
            .withMessage('Password is required.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { email, password } = req.body;

            const result = await query(
                `SELECT id, full_name, email, password_hash, role, phone, shipping_address, created_at
                 FROM users
                 WHERE email = $1`,
                [email]
            );

            if (result.rowCount === 0) {
                return res.status(401).json({ error: 'Invalid email or password.' });
            }

            const user = result.rows[0];
            const isMatch = await bcrypt.compare(password, user.password_hash);
            if (!isMatch) {
                return res.status(401).json({ error: 'Invalid email or password.' });
            }

            const token = signToken(user);

            return res.status(200).json({
                message: 'Login successful.',
                token,
                user: {
                    id: user.id,
                    fullName: user.full_name,
                    email: user.email,
                    role: user.role,
                    phone: user.phone,
                    shippingAddress: user.shipping_address,
                    createdAt: user.created_at
                }
            });
        } catch (err) {
            return next(err);
        }
    }
);

module.exports = router;
