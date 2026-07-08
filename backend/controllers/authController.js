const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const Settings = require('../models/Settings');
const { sendPasswordResetEmail, sendWelcomeEmail } = require('../utils/emailService');

const signToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });
};

const sendAuthResponse = (res, statusCode, user) => {
    const token = signToken(user._id);
    res.status(statusCode).json({
        success: true,
        token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            xConnected: user.xConnected,
            xUsername: user.xUsername,
            automationEnabled: user.automationEnabled,
        },
    });
};

// POST /api/auth/register
const register = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { name, email, password } = req.body;

    try {
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'Email already registered.' });
        }

        const user = await User.create({ name, email: email.toLowerCase(), password });

        // Create default settings
        await Settings.create({ userId: user._id });

        // Send welcome email (non-blocking)
        sendWelcomeEmail(user.email, user.name).catch((e) =>
            console.error('[Auth] Welcome email failed:', e.message)
        );

        sendAuthResponse(res, 201, user);
    } catch (err) {
        console.error('[Auth] Register error:', err);
        res.status(500).json({ success: false, message: 'Registration failed. Please try again.' });
    }
};

// POST /api/auth/login
const login = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        if (!user.isActive) {
            return res.status(403).json({ success: false, message: 'Account deactivated. Contact support.' });
        }

        // Update last login
        await User.findByIdAndUpdate(user._id, { lastLogin: new Date() });

        sendAuthResponse(res, 200, user);
    } catch (err) {
        console.error('[Auth] Login error:', err);
        res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
    }
};

// POST /api/auth/logout
const logout = (req, res) => {
    res.json({ success: true, message: 'Logged out successfully.' });
};

// GET /api/auth/me
const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        res.json({ success: true, user });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch user.' });
    }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
    const { email } = req.body;
    if (!email) {
        return res.status(400).json({ success: false, message: 'Email is required.' });
    }

    try {
        const user = await User.findOne({ email: email.toLowerCase() });

        // Always return success to prevent email enumeration
        if (!user) {
            return res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
        }

        // Generate secure reset token
        const resetToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

        await User.findByIdAndUpdate(user._id, {
            resetPasswordToken: hashedToken,
            resetPasswordExpiry: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        });

        await sendPasswordResetEmail(user.email, resetToken);

        res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
    } catch (err) {
        console.error('[Auth] Forgot password error:', err);
        res.status(500).json({ success: false, message: 'Failed to process request.' });
    }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res) => {
    const { token, password } = req.body;

    if (!token || !password || password.length < 8) {
        return res.status(400).json({ success: false, message: 'Valid token and password (min 8 chars) are required.' });
    }

    try {
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpiry: { $gt: new Date() },
        }).select('+resetPasswordToken +resetPasswordExpiry');

        if (!user) {
            return res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
        }

        user.password = password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpiry = undefined;
        await user.save();

        res.json({ success: true, message: 'Password reset successfully. You can now log in.' });
    } catch (err) {
        console.error('[Auth] Reset password error:', err);
        res.status(500).json({ success: false, message: 'Password reset failed.' });
    }
};

// PUT /api/auth/update-profile
const updateProfile = async (req, res) => {
    const { name } = req.body;
    if (!name || name.trim().length < 2) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
    }

    try {
        const user = await User.findByIdAndUpdate(
            req.user._id,
            { name: name.trim() },
            { new: true, runValidators: true }
        );
        res.json({ success: true, user });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Profile update failed.' });
    }
};

// PUT /api/auth/change-password
const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword || newPassword.length < 8) {
        return res.status(400).json({ success: false, message: 'Current and new password (min 8 chars) are required.' });
    }

    try {
        const user = await User.findById(req.user._id).select('+password');
        if (!(await user.comparePassword(currentPassword))) {
            return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
        }

        user.password = newPassword;
        await user.save();

        res.json({ success: true, message: 'Password changed successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Password change failed.' });
    }
};

module.exports = {
    register,
    login,
    logout,
    getMe,
    forgotPassword,
    resetPassword,
    updateProfile,
    changePassword,
};
