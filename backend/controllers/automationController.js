const User = require('../models/User');
const Settings = require('../models/Settings');
const { triggerForUser, getDebugStatus } = require('../services/schedulerService');

// GET /api/automation/settings
const getSettings = async (req, res) => {
    try {
        let settings = await Settings.findOne({ userId: req.user._id });
        if (!settings) {
            settings = await Settings.create({ userId: req.user._id });
        }
        res.json({ success: true, settings });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch settings.' });
    }
};

// PUT /api/automation/settings
const updateSettings = async (req, res) => {
    const allowed = ['categories', 'postsPerDay', 'postingInterval', 'language', 'includeHashtags', 'tone'];
    const updates = {};

    allowed.forEach((key) => {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
    });

    if (updates.categories) {
        const valid = ['politics', 'business', 'technology', 'sports', 'entertainment', 'health', 'general'];
        const invalid = updates.categories.filter((c) => !valid.includes(c));
        if (invalid.length) {
            return res.status(400).json({ success: false, message: `Invalid categories: ${invalid.join(', ')}` });
        }
        if (updates.categories.length === 0) {
            return res.status(400).json({ success: false, message: 'Select at least one category.' });
        }
    }

    if (updates.postsPerDay && (updates.postsPerDay < 1 || updates.postsPerDay > 24)) {
        return res.status(400).json({ success: false, message: 'Posts per day must be between 1 and 24.' });
    }

    if (updates.postingInterval && updates.postingInterval < 1) {
        return res.status(400).json({ success: false, message: 'Minimum posting interval is 1 minute.' });
    }

    try {
        const settings = await Settings.findOneAndUpdate(
            { userId: req.user._id },
            updates,
            { new: true, upsert: true, runValidators: true }
        );
        res.json({ success: true, settings });
    } catch (err) {
        console.error('[Automation] Update settings error:', err);
        res.status(500).json({ success: false, message: 'Failed to update settings.' });
    }
};

// POST /api/automation/toggle
const toggleAutomation = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user.xConnected) {
            return res.status(400).json({
                success: false,
                message: 'Connect your X account first to enable automation.',
            });
        }

        const newState = !user.automationEnabled;
        await User.findByIdAndUpdate(req.user._id, { automationEnabled: newState });

        res.json({
            success: true,
            automationEnabled: newState,
            message: `Automation ${newState ? 'enabled' : 'disabled'} successfully.`,
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to toggle automation.' });
    }
};

// POST /api/automation/trigger - Manual trigger
const triggerNow = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user.xConnected) {
            return res.status(400).json({ success: false, message: 'X account not connected.' });
        }

        // Run and wait so the response includes the result
        let result;
        try {
            result = await triggerForUser(req.user._id);
        } catch (e) {
            return res.status(400).json({ success: false, message: e.message });
        }

        res.json({ success: true, message: 'Automation triggered.', result });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to trigger automation.' });
    }
};

// GET /api/automation/debug - Full status check
const debugStatus = async (req, res) => {
    try {
        const status = await getDebugStatus(req.user._id);
        res.json({ success: true, status });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = { getSettings, updateSettings, toggleAutomation, triggerNow, debugStatus };
