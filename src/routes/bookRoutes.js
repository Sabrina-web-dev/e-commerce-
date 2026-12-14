const express = require('express');
const { body, param } = require('express-validator');
const { query } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

const SORT_CLAUSES = {
    newest: 'b.created_at DESC, b.id DESC',
    price_asc: 'b.price ASC, b.id ASC',
    price_desc: 'b.price DESC, b.id DESC',
    rating: 'avg_rating DESC, review_count DESC, b.id ASC',
    title: 'b.title ASC'
};

router.get('/', async (req, res, next) => {
    try {
        const { search, category, minPrice, maxPrice, inStock, sort } = req.query;
        const conditions = [];
        const params = [];

        if (search && String(search).trim()) {
            params.push(`%${String(search).trim()}%`);
            const idx = params.length;
            conditions.push(`(b.title ILIKE $${idx} OR b.author ILIKE $${idx} OR b.isbn ILIKE $${idx})`);
        }

        if (category && String(category).trim() && String(category).trim() !== 'all') {
            const catVal = String(category).trim();
            if (/^\d+$/.test(catVal)) {
                params.push(Number(catVal));
                conditions.push(`b.category_id = $${params.length}`);
            } else {
                params.push(catVal);
                conditions.push(`c.slug = $${params.length}`);
            }
        }

        if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
            params.push(Number(minPrice));
            conditions.push(`b.price >= $${params.length}`);
        }

        if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
            params.push(Number(maxPrice));
            conditions.push(`b.price <= $${params.length}`);
        }

        if (inStock === 'true') {
            conditions.push('b.stock_quantity > 0');
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const orderBy = SORT_CLAUSES[sort] || SORT_CLAUSES.newest;

        const sql = `
            SELECT b.id,
                   b.category_id,
                   c.name AS category_name,
                   c.slug AS category_slug,
                   b.title,
                   b.author,
                   b.isbn,
                   b.description,
                   b.price::float AS price,
                   b.stock_quantity,
                   b.image_url,
                   b.published_year,
                   b.created_at,
                   b.updated_at,
                   COALESCE(ROUND(AVG(r.rating), 1)::float, 0) AS avg_rating,
                   COUNT(r.id)::int AS review_count
            FROM books b
            JOIN categories c ON c.id = b.category_id
            LEFT JOIN reviews r ON r.book_id = b.id
            ${whereClause}
            GROUP BY b.id, c.id
            ORDER BY ${orderBy}
        `;

        const result = await query(sql, params);
        return res.status(200).json({ books: result.rows });
    } catch (err) {
        return next(err);
    }
});

router.get(
    '/:id',
    [param('id').isInt({ min: 1 }).withMessage('Invalid book ID.')],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const bookId = Number(req.params.id);

            const bookRes = await query(
                `SELECT b.id,
                        b.category_id,
                        c.name AS category_name,
                        c.slug AS category_slug,
                        b.title,
                        b.author,
                        b.isbn,
                        b.description,
                        b.price::float AS price,
                        b.stock_quantity,
                        b.image_url,
                        b.published_year,
                        b.created_at,
                        b.updated_at,
                        COALESCE(ROUND(AVG(r.rating), 1)::float, 0) AS avg_rating,
                        COUNT(r.id)::int AS review_count
                 FROM books b
                 JOIN categories c ON c.id = b.category_id
                 LEFT JOIN reviews r ON r.book_id = b.id
                 WHERE b.id = $1
                 GROUP BY b.id, c.id`,
                [bookId]
            );

            if (bookRes.rowCount === 0) {
                return res.status(404).json({ error: 'Book not found.' });
            }

            const reviewsRes = await query(
                `SELECT r.id,
                        r.book_id,
                        r.user_id,
                        u.full_name,
                        r.rating,
                        r.comment,
                        r.created_at
                 FROM reviews r
                 JOIN users u ON u.id = r.user_id
                 WHERE r.book_id = $1
                 ORDER BY r.created_at DESC`,
                [bookId]
            );

            return res.status(200).json({
                book: {
                    ...bookRes.rows[0],
                    reviews: reviewsRes.rows
                }
            });
        } catch (err) {
            return next(err);
        }
    }
);

const bookValidationRules = [
    body('title')
        .trim()
        .isLength({ min: 2, max: 200 })
        .withMessage('Title must be between 2 and 200 characters.'),
    body('author')
        .trim()
        .isLength({ min: 2, max: 150 })
        .withMessage('Author must be between 2 and 150 characters.'),
    body('isbn')
        .trim()
        .isLength({ min: 10, max: 20 })
        .withMessage('ISBN must be between 10 and 20 characters.'),
    body('categoryId')
        .isInt({ min: 1 })
        .withMessage('A valid category ID is required.'),
    body('description')
        .trim()
        .isLength({ min: 10, max: 3000 })
        .withMessage('Description must be between 10 and 3000 characters.'),
    body('price')
        .isFloat({ min: 0 })
        .withMessage('Price must be a non-negative number.'),
    body('stockQuantity')
        .isInt({ min: 0 })
        .withMessage('Stock quantity must be a non-negative integer.'),
    body('publishedYear')
        .optional({ values: 'falsy' })
        .isInt({ min: 1450, max: 2100 })
        .withMessage('Published year must be between 1450 and 2100.'),
    body('imageUrl')
        .optional({ values: 'falsy' })
        .trim()
        .isURL({ protocols: ['http', 'https'], require_protocol: true })
        .withMessage('Image URL must be a valid HTTP or HTTPS URL.')
];

router.post(
    '/',
    authenticateToken,
    requireAdmin,
    bookValidationRules,
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const {
                title,
                author,
                isbn,
                categoryId,
                description,
                price,
                stockQuantity,
                publishedYear = null,
                imageUrl = null
            } = req.body;

            const catExists = await query('SELECT id FROM categories WHERE id = $1', [Number(categoryId)]);
            if (catExists.rowCount === 0) {
                return res.status(400).json({ error: 'Selected category does not exist.' });
            }

            const duplicateIsbn = await query('SELECT id FROM books WHERE isbn = $1', [isbn]);
            if (duplicateIsbn.rowCount > 0) {
                return res.status(409).json({ error: 'A book with this ISBN already exists.' });
            }

            const result = await query(
                `INSERT INTO books (category_id, title, author, isbn, description, price, stock_quantity, image_url, published_year)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                 RETURNING id, category_id, title, author, isbn, description, price::float AS price, stock_quantity, image_url, published_year, created_at, updated_at`,
                [
                    Number(categoryId),
                    title,
                    author,
                    isbn,
                    description,
                    Number(price),
                    Number(stockQuantity),
                    imageUrl || null,
                    publishedYear ? Number(publishedYear) : null
                ]
            );

            return res.status(201).json({
                message: 'Book added successfully.',
                book: result.rows[0]
            });
        } catch (err) {
            return next(err);
        }
    }
);

router.put(
    '/:id',
    authenticateToken,
    requireAdmin,
    [param('id').isInt({ min: 1 }).withMessage('Invalid book ID.'), ...bookValidationRules],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const bookId = Number(req.params.id);
            const {
                title,
                author,
                isbn,
                categoryId,
                description,
                price,
                stockQuantity,
                publishedYear = null,
                imageUrl = null
            } = req.body;

            const catExists = await query('SELECT id FROM categories WHERE id = $1', [Number(categoryId)]);
            if (catExists.rowCount === 0) {
                return res.status(400).json({ error: 'Selected category does not exist.' });
            }

            const duplicateIsbn = await query('SELECT id FROM books WHERE isbn = $1 AND id <> $2', [isbn, bookId]);
            if (duplicateIsbn.rowCount > 0) {
                return res.status(409).json({ error: 'Another book already uses this ISBN.' });
            }

            const result = await query(
                `UPDATE books
                 SET category_id = $1,
                     title = $2,
                     author = $3,
                     isbn = $4,
                     description = $5,
                     price = $6,
                     stock_quantity = $7,
                     image_url = $8,
                     published_year = $9,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $10
                 RETURNING id, category_id, title, author, isbn, description, price::float AS price, stock_quantity, image_url, published_year, created_at, updated_at`,
                [
                    Number(categoryId),
                    title,
                    author,
                    isbn,
                    description,
                    Number(price),
                    Number(stockQuantity),
                    imageUrl || null,
                    publishedYear ? Number(publishedYear) : null,
                    bookId
                ]
            );

            if (result.rowCount === 0) {
                return res.status(404).json({ error: 'Book not found.' });
            }

            return res.status(200).json({
                message: 'Book updated successfully.',
                book: result.rows[0]
            });
        } catch (err) {
            return next(err);
        }
    }
);

router.delete(
    '/:id',
    authenticateToken,
    requireAdmin,
    [param('id').isInt({ min: 1 }).withMessage('Invalid book ID.')],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const bookId = Number(req.params.id);

            const orderedCheck = await query(
                'SELECT COUNT(*)::int AS count FROM order_items WHERE book_id = $1',
                [bookId]
            );
            if (orderedCheck.rows[0].count > 0) {
                return res.status(409).json({
                    error: 'Cannot delete book because it is part of existing customer orders. Set stock to 0 instead.'
                });
            }

            const result = await query('DELETE FROM books WHERE id = $1 RETURNING id', [bookId]);
            if (result.rowCount === 0) {
                return res.status(404).json({ error: 'Book not found.' });
            }

            return res.status(200).json({ message: 'Book deleted successfully.' });
        } catch (err) {
            return next(err);
        }
    }
);

router.post(
    '/:id/reviews',
    authenticateToken,
    [
        param('id').isInt({ min: 1 }).withMessage('Invalid book ID.'),
        body('rating')
            .isInt({ min: 1, max: 5 })
            .withMessage('Rating must be an integer between 1 and 5.'),
        body('comment')
            .trim()
            .isLength({ min: 5, max: 1000 })
            .withMessage('Comment must be between 5 and 1000 characters.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const bookId = Number(req.params.id);
            const { rating, comment } = req.body;

            const bookExists = await query('SELECT id FROM books WHERE id = $1', [bookId]);
            if (bookExists.rowCount === 0) {
                return res.status(404).json({ error: 'Book not found.' });
            }

            const existingReview = await query(
                'SELECT id FROM reviews WHERE book_id = $1 AND user_id = $2',
                [bookId, req.user.id]
            );
            if (existingReview.rowCount > 0) {
                return res.status(409).json({ error: 'You have already submitted a review for this book.' });
            }

            const result = await query(
                `INSERT INTO reviews (book_id, user_id, rating, comment)
                 VALUES ($1, $2, $3, $4)
                 RETURNING id, book_id, user_id, rating, comment, created_at`,
                [bookId, req.user.id, Number(rating), comment]
            );

            return res.status(201).json({
                message: 'Review submitted successfully.',
                review: {
                    ...result.rows[0],
                    full_name: req.user.fullName
                }
            });
        } catch (err) {
            return next(err);
        }
    }
);

module.exports = router;
