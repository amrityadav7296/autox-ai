const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            unique: true,
        },
        categories: {
            type: [String],
            enum: ['politics', 'business', 'technology', 'sports', 'entertainment', 'health', 'general'],
            default: ['technology'],
            validate: {
                validator: (arr) => arr.length > 0 && arr.length <= 5,
                message: 'Select between 1 and 5 categories',
            },
        },
        postsPerDay: {
            type: Number,
            default: 3,
            min: [1, 'Minimum 1 post per day'],
            max: [24, 'Maximum 24 posts per day'],
        },
        postingInterval: {
            type: Number,
            default: 60, // minutes between posts (1 hour default)
            min: [1, 'Minimum interval is 1 minute'],
        },
        language: {
            type: String,
            default: 'en',
            enum: ['en', 'es', 'fr', 'de', 'pt', 'ja', 'ar', 'hi'],
        },
        includeHashtags: {
            type: Boolean,
            default: true,
        },
        tone: {
            type: String,
            enum: ['neutral', 'professional', 'casual', 'analytical'],
            default: 'neutral',
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model('Settings', settingsSchema);
