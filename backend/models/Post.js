const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        content: {
            type: String,
            required: true,
            maxlength: [280, 'Post content cannot exceed 280 characters'],
        },
        sourceArticle: {
            title: String,
            url: String,
            image: String,
            category: String,
            source: String,
        },
        tweetId: {
            type: String,
            default: null,
        },
        status: {
            type: String,
            enum: ['pending', 'posted', 'failed', 'skipped'],
            default: 'pending',
            index: true,
        },
        retryCount: {
            type: Number,
            default: 0,
        },
        errorMessage: {
            type: String,
            default: null,
        },
        postedAt: {
            type: Date,
            default: null,
        },
        // Engagement metrics (populated after posting)
        engagement: {
            likes: { type: Number, default: 0 },
            retweets: { type: Number, default: 0 },
            replies: { type: Number, default: 0 },
            impressions: { type: Number, default: 0 },
        },
    },
    {
        timestamps: true,
    }
);

// Compound index for deduplication
postSchema.index({ userId: 1, createdAt: -1 });
postSchema.index({ status: 1, userId: 1 });

module.exports = mongoose.model('Post', postSchema);
