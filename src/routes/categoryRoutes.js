const express = require('express');
const { body, param } = require('express-validator');
const { query } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

function toSlug(value) {
    return String(value)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

router.get('/', async (_req, res, next) => {
    try {
        const result = await query(
            `SELECT c.id,
                    c.name,
                    c.slug,
                    c.description,
                    c.created_at,
                    COUNT(b.id)::int AS book_count
             FROM categories c
             LEFT JOIN books b ON b.category_id = c.id
             GROUP BY c.id
             ORDER BY c.name ASC`
        );
        return res.status(200).json({ categories: result.rows });
    } catch (err) {
        return next(err);
    }
});

router.post(
    '/',
    authenticateToken,
    requireAdmin,
    [
        body('name')
            .trim()
            .isLength({ min: 2, max: 80 })
            .withMessage('Category name must be between 2 and 80 characters.'),
        body('slug')
            .optional({ values: 'falsy' })
            .trim()
            .matches(/^[a-z0-9-]+$/)
            .withMessage('Slug may only contain lowercase letters, numbers, and hyphens.'),
        body('description')
            .optional({ values: 'falsy' })
            .trim()
            .isLength({ max: 500 })
            .withMessage('Description must not exceed 500 characters.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const { name, description = null } = req.body;
            const slug = req.body.slug ? toSlug(req.body.slug) : toSlug(name);

            if (!slug) {
                return res.status(400).json({ error: 'A valid category slug could not be generated.' });
            }

            const duplicate = await query(
                'SELECT id FROM categories WHERE LOWER(name) = LOWER($1) OR slug = $2',
                [name, slug]
            );
            if (duplicate.rowCount > 0) {
                return res.status(409).json({ error: 'A category with this name or slug already exists.' });
            }

            const result = await query(
                `INSERT INTO categories (name, slug, description)
                 VALUES ($1, $2, $3)
                 RETURNING id, name, slug, description, created_at`,
                [name, slug, description]
            );

            return res.status(201).json({
                message: 'Category created successfully.',
                category: { ...result.rows[0], book_count: 0 }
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
    [
        param('id').isInt({ min: 1 }).withMessage('Invalid category ID.'),
        body('name')
            .trim()
            .isLength({ min: 2, max: 80 })
            .withMessage('Category name must be between 2 and 80 characters.'),
        body('slug')
            .optional({ values: 'falsy' })
            .trim()
            .matches(/^[a-z0-9-]+$/)
            .withMessage('Slug may only contain lowercase letters, numbers, and hyphens.'),
        body('description')
            .optional({ values: 'null' })
            .trim()
            .isLength({ max: 500 })
            .withMessage('Description must not exceed 500 characters.')
    ],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const categoryId = Number(req.params.id);
            const { name, description = null } = req.body;
            const slug = req.body.slug ? toSlug(req.body.slug) : toSlug(name);

            const duplicate = await query(
                'SELECT id FROM categories WHERE (LOWER(name) = LOWER($1) OR slug = $2) AND id <> $3',
                [name, slug, categoryId]
            );
            if (duplicate.rowCount > 0) {
                return res.status(409).json({ error: 'Another category already uses this name or slug.' });
            }

            const result = await query(
                `UPDATE categories
                 SET name = $1, slug = $2, description = $3
                 WHERE id = $4
                 RETURNING id, name, slug, description, created_at`,
                [name, slug, description || null, categoryId]
            );

            if (result.rowCount === 0) {
                return res.status(404).json({ error: 'Category not found.' });
            }

            return res.status(200).json({
                message: 'Category updated successfully.',
                category: result.rows[0]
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
    [param('id').isInt({ min: 1 }).withMessage('Invalid category ID.')],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const categoryId = Number(req.params.id);

            const linkedBooks = await query(
                'SELECT COUNT(*)::int AS count FROM books WHERE category_id = $1',
                [categoryId]
            );
            if (linkedBooks.rows[0].count > 0) {
                return res.status(409).json({
                    error: 'Cannot delete category because books are currently assigned to it.'
                });
            }

            const result = await query('DELETE FROM categories WHERE id = $1 RETURNING id', [categoryId]);
            if (result.rowCount === 0) {
                return res.status(404).json({ error: 'Category not found.' });
            }

            return res.status(200).json({ message: 'Category deleted successfully.' });
        } catch (err) {
            return next(err);
        }
    }
);

module.exports = router;
