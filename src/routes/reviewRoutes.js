const express = require('express');
const { body, param } = require('express-validator');
const { query } = require('../config/db');
const { authenticateToken } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.use(authenticateToken);

router.put(
    '/:id',
    [
        param('id').isInt({ min: 1 }).withMessage('Invalid review ID.'),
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
            const reviewId = Number(req.params.id);
            const { rating, comment } = req.body;

            const existing = await query('SELECT id, user_id FROM reviews WHERE id = $1', [reviewId]);
            if (existing.rowCount === 0) {
                return res.status(404).json({ error: 'Review not found.' });
            }

            if (existing.rows[0].user_id !== req.user.id) {
                return res.status(403).json({ error: 'You can only edit your own reviews.' });
            }

            const result = await query(
                `UPDATE reviews
                 SET rating = $1, comment = $2
                 WHERE id = $3
                 RETURNING id, book_id, user_id, rating, comment, created_at`,
                [Number(rating), comment, reviewId]
            );

            return res.status(200).json({
                message: 'Review updated successfully.',
                review: result.rows[0]
            });
        } catch (err) {
            return next(err);
        }
    }
);

router.delete(
    '/:id',
    [param('id').isInt({ min: 1 }).withMessage('Invalid review ID.')],
    handleValidationErrors,
    async (req, res, next) => {
        try {
            const reviewId = Number(req.params.id);

            const existing = await query('SELECT id, user_id FROM reviews WHERE id = $1', [reviewId]);
            if (existing.rowCount === 0) {
                return res.status(404).json({ error: 'Review not found.' });
            }

            if (existing.rows[0].user_id !== req.user.id && req.user.role !== 'admin') {
                return res.status(403).json({ error: 'You do not have permission to delete this review.' });
            }

            await query('DELETE FROM reviews WHERE id = $1', [reviewId]);
            return res.status(200).json({ message: 'Review deleted successfully.' });
        } catch (err) {
            return next(err);
        }
    }
);

module.exports = router;
