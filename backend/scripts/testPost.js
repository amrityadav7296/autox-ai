/**
 * Test posting a tweet directly with your stored tokens
 * Usage: node scripts/testPost.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const { postTweet } = require('../services/xService');

(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB connected\n');

    const user = await User.findOne({ xConnected: true })
        .select('+xAccessToken +xRefreshToken xTokenExpiry xUsername xConnected');

    if (!user) {
        console.error('❌ No X-connected user found');
        process.exit(1);
    }

    console.log(`Testing post for @${user.xUsername}...`);
    console.log(`Has access token: ${!!user.xAccessToken}`);
    console.log(`Token expiry: ${user.xTokenExpiry}\n`);

    try {
        const testContent = `AutoX AI test post — ${new Date().toISOString()} #AutoXAI`;
        console.log(`Posting: "${testContent}"`);
        const tweet = await postTweet(user, testContent);
        console.log(`\n✅ SUCCESS! Tweet ID: ${tweet.id}`);
        console.log(`View at: https://x.com/${user.xUsername}/status/${tweet.id}`);
    } catch (err) {
        console.error(`\n❌ Post failed: ${err.message}`);
        if (err.data) {
            console.error('X API response:', JSON.stringify(err.data, null, 2));
        }
        console.log('\n--- Troubleshooting ---');
        console.log('402 CreditsDepleted → Your X Developer account needs credits or proper tier');
        console.log('401 Unauthorized    → Reconnect your X account (token expired)');
        console.log('403 Forbidden       → App needs Read+Write permission in X Developer Portal');
    }

    await mongoose.disconnect();
})();
