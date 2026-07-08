const User = require('../models/User');
const { encrypt } = require('../utils/encrypt');
const xService = require('../services/xService');

// Temporary in-memory state store (use Redis in production)
const oauthStateStore = new Map();

// GET /api/x/auth - Initiate X OAuth flow
const initiateAuth = async (req, res) => {
    try {
        const { url, codeVerifier, state } = xService.generateAuthUrl();

        // Store verifier mapped to state (expires in 10 min)
        oauthStateStore.set(state, {
            codeVerifier,
            userId: req.user._id.toString(),
            expiry: Date.now() + 10 * 60 * 1000,
        });

        // Cleanup old entries
        for (const [key, val] of oauthStateStore.entries()) {
            if (Date.now() > val.expiry) oauthStateStore.delete(key);
        }

        res.json({ success: true, authUrl: url });
    } catch (err) {
        console.error('[X] Auth initiation error:', err);
        res.status(500).json({ success: false, message: 'Failed to generate X auth URL.' });
    }
};

// GET /api/x/callback - Handle OAuth callback
const handleCallback = async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
        return res.redirect(`${process.env.FRONTEND_URL}/dashboard?xError=${encodeURIComponent(error)}`);
    }

    if (!code || !state) {
        return res.redirect(`${process.env.FRONTEND_URL}/dashboard?xError=missing_params`);
    }

    const storedData = oauthStateStore.get(state);
    if (!storedData || Date.now() > storedData.expiry) {
        return res.redirect(`${process.env.FRONTEND_URL}/dashboard?xError=invalid_state`);
    }

    oauthStateStore.delete(state);

    try {
        const { accessToken, refreshToken, expiresIn, xUserId, xUsername } =
            await xService.exchangeCode(code, storedData.codeVerifier);

        const expiryDate = new Date(Date.now() + expiresIn * 1000);

        await User.findByIdAndUpdate(storedData.userId, {
            xUserId,
            xUsername,
            xAccessToken: encrypt(accessToken),
            xRefreshToken: encrypt(refreshToken),
            xTokenExpiry: expiryDate,
            xConnected: true,
        });

        res.redirect(`${process.env.FRONTEND_URL}/dashboard?xConnected=true`);
    } catch (err) {
        console.error('[X] Callback error:', err);
        res.redirect(`${process.env.FRONTEND_URL}/dashboard?xError=auth_failed`);
    }
};

// DELETE /api/x/disconnect
const disconnect = async (req, res) => {
    try {
        await xService.disconnectAccount(req.user._id);
        res.json({ success: true, message: 'X account disconnected.' });
    } catch (err) {
        console.error('[X] Disconnect error:', err);
        res.status(500).json({ success: false, message: 'Failed to disconnect X account.' });
    }
};

// GET /api/x/status
const getStatus = async (req, res) => {
    const user = await User.findById(req.user._id);
    res.json({
        success: true,
        connected: user.xConnected,
        username: user.xUsername,
        userId: user.xUserId,
    });
};

module.exports = { initiateAuth, handleCallback, disconnect, getStatus };
