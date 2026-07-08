const User = require('../models/User');
const Post = require('../models/Post');
const Settings = require('../models/Settings');

// GET /api/admin/users
const getUsers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;
        const search = req.query.search;

        const query = {};
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }

        const [users, total] = await Promise.all([
            User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            User.countDocuments(query),
        ]);

        res.json({
            success: true,
            users,
            pagination: { total, page, pages: Math.ceil(total / limit) },
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch users.' });
    }
};

// GET /api/admin/posts
const getPosts = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const [posts, total] = await Promise.all([
            Post.find()
                .populate('userId', 'name email xUsername')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Post.countDocuments(),
        ]);

        res.json({
            success: true,
            posts,
            pagination: { total, page, pages: Math.ceil(total / limit) },
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch posts.' });
    }
};

// GET /api/admin/analytics
const getAnalytics = async (req, res) => {
    try {
        const [
            totalUsers,
            activeUsers,
            xConnectedUsers,
            automationUsers,
            totalPosts,
            postedCount,
            failedCount,
            dailySignups,
            dailyPosts,
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ isActive: true }),
            User.countDocuments({ xConnected: true }),
            User.countDocuments({ automationEnabled: true }),
            Post.countDocuments(),
            Post.countDocuments({ status: 'posted' }),
            Post.countDocuments({ status: 'failed' }),

            // Daily signups for last 30 days
            User.aggregate([
                { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),

            // Daily posts for last 30 days
            Post.aggregate([
                { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        total: { $sum: 1 },
                        posted: { $sum: { $cond: [{ $eq: ['$status', 'posted'] }, 1, 0] } },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
        ]);

        res.json({
            success: true,
            analytics: {
                users: { total: totalUsers, active: activeUsers, xConnected: xConnectedUsers, automating: automationUsers },
                posts: {
                    total: totalPosts,
                    posted: postedCount,
                    failed: failedCount,
                    successRate: totalPosts > 0 ? ((postedCount / totalPosts) * 100).toFixed(1) : 0,
                },
                charts: { dailySignups, dailyPosts },
            },
        });
    } catch (err) {
        console.error('[Admin] Analytics error:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch analytics.' });
    }
};

// PATCH /api/admin/users/:id
const updateUser = async (req, res) => {
    const allowed = ['isActive', 'role'];
    const updates = {};
    allowed.forEach((key) => {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
    });

    // Prevent self-demotion
    if (req.params.id === req.user._id.toString() && updates.role === 'user') {
        return res.status(400).json({ success: false, message: 'Cannot change your own role.' });
    }

    try {
        const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
        if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
        res.json({ success: true, user });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update user.' });
    }
};

// DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
    if (req.params.id === req.user._id.toString()) {
        return res.status(400).json({ success: false, message: 'Cannot delete your own account.' });
    }

    try {
        await Promise.all([
            User.findByIdAndDelete(req.params.id),
            Post.deleteMany({ userId: req.params.id }),
            Settings.deleteOne({ userId: req.params.id }),
        ]);
        res.json({ success: true, message: 'User deleted.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to delete user.' });
    }
};

module.exports = { getUsers, getPosts, getAnalytics, updateUser, deleteUser };
