/**
 * Returns a JSON 404 response for unmatched API routes.
 */
function notFoundHandler(req, res) {
    res.status(404).json({
        error: `API endpoint not found: ${req.method} ${req.originalUrl}`
    });
}

/**
 * Global error-handling middleware that hides stack traces in production.
 */
function errorHandler(err, req, res, _next) {
    if (err && err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Malformed JSON payload.' });
    }
    if (err && err.message === 'Not allowed by CORS') {
        return res.status(403).json({ error: 'Origin not permitted by CORS policy.' });
    }

    const status = err.statusCode || err.status || 500;
    if (process.env.NODE_ENV !== 'test') {
        console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}:`, err);
    }

    const payload = {
        error: status >= 500 && process.env.NODE_ENV === 'production'
            ? 'An unexpected internal server error occurred.'
            : err.message || 'Internal server error'
    };

    if (process.env.NODE_ENV === 'development' && err.stack) {
        payload.stack = err.stack;
    }

    return res.status(status).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
