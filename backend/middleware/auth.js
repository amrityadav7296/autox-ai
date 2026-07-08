const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    try {
        let token;

        // Extract token from Authorization header
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({ success: false, message: 'Not authenticated. Please log in.' });
        }

        // Verify token
        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
            }
            return res.status(401).json({ success: false, message: 'Invalid token.' });
        }

        // Fetch user
        const user = await User.findById(decoded.id).select('+xAccessToken +xRefreshToken');
        if (!user) {
            return res.status(401).json({ success: false, message: 'User no longer exists.' });
        }

        if (!user.isActive) {
            return res.status(403).json({ success: false, message: 'Account has been deactivated.' });
        }

        req.user = user;
        next();
    } catch (error) {
        console.error('[Auth Middleware]', error);
        res.status(500).json({ success: false, message: 'Authentication error.' });
    }
};

module.exports = { protect };
