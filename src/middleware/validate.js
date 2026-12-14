const { validationResult } = require('express-validator');

/**
 * Collects express-validator errors and responds with HTTP 400 when validation fails.
 */
function handleValidationErrors(req, res, next) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors.array().map((err) => ({
                field: err.path,
                message: err.msg
            }))
        });
    }
    return next();
}

module.exports = { handleValidationErrors };
