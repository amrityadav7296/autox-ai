const mongoose = require('mongoose');

const creatorInspirationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        // X handle of the creator to draw inspiration from (e.g. "narendramodi")
        xHandle: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            // strip leading @ if user includes it
            set: (v) => v.replace(/^@/, '').toLowerCase().trim(),
        },
        // Display label the user gives this creator
        label: {
            type: String,
            trim: true,
            default: '',
        },
        // Whether to include this creator in automated posting
        autoEnabled: {
            type: Boolean,
            default: false,
        },
        // Style profile derived from their tweets (filled after first fetch)
        styleProfile: {
            tone: { type: String, default: '' },
            avgLength: { type: Number, default: 0 },
            usesHashtags: { type: Boolean, default: true },
            usesEmoji: { type: Boolean, default: false },
            sampleTweets: { type: [String], default: [] },
        },
        lastFetchedAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

// One handle per user (no duplicates)
creatorInspirationSchema.index({ userId: 1, xHandle: 1 }, { unique: true });

module.exports = mongoose.model('CreatorInspiration', creatorInspirationSchema);
