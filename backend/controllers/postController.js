const Post = require('../models/Post');

// GET /api/posts
const getPosts = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = Math.min(parseInt(req.query.limit) || 20, 100);
        const skip = (page - 1) * limit;
        const status = req.query.status;

        const query = { userId: req.user._id };
        if (status && ['pending', 'posted', 'failed', 'skipped'].includes(status)) {
            query.status = status;
        }

        const [posts, total] = await Promise.all([
            Post.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            Post.countDocuments(query),
        ]);

        res.json({
            success: true,
            posts,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit),
                limit,
            },
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch posts.' });
    }
};

// GET /api/posts/analytics
const getAnalytics = async (req, res) => {
    try {
        const userId = req.user._id;

        // Aggregate stats
        const [statusStats, dailyStats, categoryStats] = await Promise.all([
            // Status breakdown
            Post.aggregate([
                { $match: { userId } },
                { $group: { _id: '$status', count: { $sum: 1 } } },
            ]),

            // Daily posts for last 30 days
            Post.aggregate([
                {
                    $match: {
                        userId,
                        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
                    },
                },
                {
                    $group: {
                        _id: {
                            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
                        },
                        total: { $sum: 1 },
                        posted: { $sum: { $cond: [{ $eq: ['$status', 'posted'] }, 1, 0] } },
                        failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
                    },
                },
                { $sort: { _id: 1 } },
            ]),

            // Category breakdown
            Post.aggregate([
                { $match: { userId, status: 'posted' } },
                { $group: { _id: '$sourceArticle.category', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
            ]),
        ]);

        // Calculate overall stats
        const totalPosts = statusStats.reduce((acc, s) => acc + s.count, 0);
        const postedCount = statusStats.find((s) => s._id === 'posted')?.count || 0;
        const failedCount = statusStats.find((s) => s._id === 'failed')?.count || 0;
        const successRate = totalPosts > 0 ? ((postedCount / totalPosts) * 100).toFixed(1) : 0;

        res.json({
            success: true,
            analytics: {
                overview: {
                    total: totalPosts,
                    posted: postedCount,
                    failed: failedCount,
                    successRate: parseFloat(successRate),
                },
                statusBreakdown: statusStats,
                dailyActivity: dailyStats,
                categoryBreakdown: categoryStats,
            },
        });
    } catch (err) {
        console.error('[Posts] Analytics error:', err);
        res.status(500).json({ success: false, message: 'Failed to fetch analytics.' });
    }
};

// DELETE /api/posts/:id
const deletePost = async (req, res) => {
    try {
        const post = await Post.findOne({ _id: req.params.id, userId: req.user._id });
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found.' });
        }

        await Post.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Post deleted.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to delete post.' });
    }
};

module.exports = { getPosts, getAnalytics, deletePost };
