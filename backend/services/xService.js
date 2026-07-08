const { TwitterApi } = require('twitter-api-v2');
const axios = require('axios');
const { encrypt, decrypt } = require('../utils/encrypt');
const User = require('../models/User');

const getOAuthClient = () => {
    return new TwitterApi({
        clientId: process.env.X_CLIENT_ID,
        clientSecret: process.env.X_CLIENT_SECRET,
    });
};

/**
 * Generate OAuth 2.0 authorization URL
 */
const generateAuthUrl = () => {
    const client = getOAuthClient();
    const { url, codeVerifier, state } = client.generateOAuth2AuthLink(
        process.env.X_CALLBACK_URL,
        {
            scope: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
        }
    );
    return { url, codeVerifier, state };
};

/**
 * Exchange OAuth code for tokens
 */
const exchangeCode = async (code, codeVerifier) => {
    const client = getOAuthClient();
    const {
        client: loggedClient,
        accessToken,
        refreshToken,
        expiresIn,
    } = await client.loginWithOAuth2({
        code,
        codeVerifier,
        redirectUri: process.env.X_CALLBACK_URL,
    });

    // Get current user info
    const { data: me } = await loggedClient.v2.me();

    return {
        accessToken,
        refreshToken,
        expiresIn,
        xUserId: me.id,
        xUsername: me.username,
    };
};

/**
 * Refresh an expired access token
 */
const refreshAccessToken = async (userId) => {
    const user = await User.findById(userId).select('+xRefreshToken +xAccessToken');
    if (!user || !user.xRefreshToken) {
        throw new Error('No refresh token available');
    }

    const decryptedRefreshToken = decrypt(user.xRefreshToken);
    const client = getOAuthClient();

    const { accessToken, refreshToken: newRefreshToken, expiresIn } = await client.refreshOAuth2Token(
        decryptedRefreshToken
    );

    // Update stored tokens
    const expiryDate = new Date(Date.now() + expiresIn * 1000);
    await User.findByIdAndUpdate(userId, {
        xAccessToken: encrypt(accessToken),
        xRefreshToken: encrypt(newRefreshToken || decryptedRefreshToken),
        xTokenExpiry: expiryDate,
    });

    return accessToken;
};

/**
 * Get a valid access token for a user (refreshing if needed)
 */
const getValidAccessToken = async (user) => {
    const decryptedToken = decrypt(user.xAccessToken);

    // Check if token needs refresh (refresh 5 min before expiry)
    if (user.xTokenExpiry && new Date() >= new Date(user.xTokenExpiry.getTime() - 5 * 60 * 1000)) {
        return refreshAccessToken(user._id);
    }

    return decryptedToken;
};

/**
 * Get an OAuth 1.0a app-level client for media upload.
 * Media upload uses v1.1 which requires consumer keys + access tokens.
 * Returns null if v1 keys are not configured.
 */
const getV1Client = () => {
    const { X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_TOKEN_SECRET } = process.env;
    if (!X_API_KEY || !X_API_SECRET || !X_ACCESS_TOKEN || !X_ACCESS_TOKEN_SECRET) {
        return null;
    }
    return new TwitterApi({
        appKey: X_API_KEY,
        appSecret: X_API_SECRET,
        accessToken: X_ACCESS_TOKEN,
        accessSecret: X_ACCESS_TOKEN_SECRET,
    });
};

/**
 * Download image from URL and return buffer + mime type
 */
const downloadImage = async (imageUrl) => {
    const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: 12000,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'image/webp,image/jpeg,image/*,*/*',
        },
        maxContentLength: 5 * 1024 * 1024, // 5MB max
    });
    const contentType = response.headers['content-type']?.split(';')[0] || 'image/jpeg';
    // Only allow image types X accepts
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const mimeType = allowed.includes(contentType) ? contentType : 'image/jpeg';
    return { buffer: Buffer.from(response.data), mimeType };
};
class XCreditsDepletedError extends Error {
    constructor() {
        super('X API credits depleted. Upgrade to X Basic plan at developer.twitter.com or wait for monthly reset.');
        this.name = 'XCreditsDepletedError';
        this.code = 402;
    }
}

/**
 * Wrap any X API call and convert 402 into a clear XCreditsDepletedError
 */
const withCreditCheck = async (fn) => {
    try {
        return await fn();
    } catch (err) {
        if (err.code === 402 || err.data?.title === 'CreditsDepleted') {
            throw new XCreditsDepletedError();
        }
        throw err;
    }
};

/**
 * Post a tweet on behalf of a user, optionally with an image.
 * Image upload uses OAuth 1.0a v1.1 (requires X_API_KEY etc. in .env).
 * Tweet post uses OAuth 2.0 user token.
 */
const postTweet = async (user, content, imageUrl = null) => {
    const accessToken = await getValidAccessToken(user);
    const userClient = new TwitterApi(accessToken);

    return withCreditCheck(async () => {
        // Try to attach image if URL provided
        if (imageUrl) {
            const v1Client = getV1Client();
            if (!v1Client) {
                console.warn('[xService] V1 keys not configured — posting without image. Add X_API_KEY etc. to .env');
            } else {
                try {
                    const { buffer, mimeType } = await downloadImage(imageUrl);
                    console.log(`[xService] Uploading image (${mimeType}, ${(buffer.length / 1024).toFixed(0)}KB)...`);

                    // Upload via v1.1 (OAuth 1.0a) — this is the only supported way for media upload
                    const mediaId = await v1Client.v1.uploadMedia(buffer, { mimeType });
                    console.log(`[xService] Media uploaded: ${mediaId}`);

                    // Post tweet with media via v2 user token
                    const { data } = await userClient.v2.tweet({
                        text: content,
                        media: { media_ids: [mediaId] },
                    });
                    console.log(`[xService] ✅ Tweet with image posted: ${data.id}`);
                    return data;
                } catch (mediaErr) {
                    if (mediaErr instanceof XCreditsDepletedError) throw mediaErr;
                    console.warn(`[xService] Image upload failed (${mediaErr.message}) — falling back to text-only`);
                }
            }
        }

        // Text-only tweet
        const { data } = await userClient.v2.tweet(content);
        return data;
    });
};

/**
 * Disconnect X account from user
 */
const disconnectAccount = async (userId) => {
    await User.findByIdAndUpdate(userId, {
        xUserId: null,
        xUsername: null,
        xAccessToken: null,
        xRefreshToken: null,
        xTokenExpiry: null,
        xConnected: false,
        automationEnabled: false,
    });
};

module.exports = {
    generateAuthUrl,
    exchangeCode,
    refreshAccessToken,
    getValidAccessToken,
    postTweet,
    disconnectAccount,
};
