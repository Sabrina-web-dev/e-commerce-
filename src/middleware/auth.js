const jwt = require('jsonwebtoken');

function getJwtSecret() {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not configured.');
    }
    return process.env.JWT_SECRET;
}

/**
 * Verifies Bearer JWT token and attaches authenticated user payload to req.user.
 */
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required. Please provide a Bearer token.' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return res.status(401).json({ error: 'Authentication token is missing.' });
    }

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        req.user = {
            id: decoded.id,
            email: decoded.email,
            role: decoded.role,
            fullName: decoded.fullName
        };
        return next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired authentication token.' });
    }
}

/**
 * Restricts route access to users with the 'admin' role.
 */
function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    return next();
}

module.exports = { authenticateToken, requireAdmin, getJwtSecret };
