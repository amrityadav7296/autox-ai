const axios = require('axios');
const { decrypt } = require('../utils/encrypt');
const User = require('../models/User');
const CreatorInspiration = require('../models/CreatorInspiration');
const Post = require('../models/Post');
const { postTweet } = require('../services/xService');

// ─── Nitter instances (tried in order until one works) ───────────────────────
const NITTER_INSTANCES = [
    'https://nitter.net',
    'https://nitter.1d4.us',
    'https://nitter.kavin.rocks',
    'https://nitter.poast.org',
];

/**
 * Fetch up to 15 recent tweets from any public X handle via Nitter RSS.
 * Zero API credits needed — works on free X tier.
 */
const fetchCreatorTweets = async (xHandle) => {
    const handle = xHandle.replace(/^@/, '');
    let lastErr = null;

    for (const base of NITTER_INSTANCES) {
        try {
            const url = `${base}/${handle}/rss`;
            const response = await axios.get(url, {
                timeout: 9000,
                headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AutoXBot/1.0)' },
            });

            // Parse <description> CDATA blocks — first item is the channel description, skip it
            const rawItems = response.data.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/g) || [];
            const tweets = rawItems
                .slice(1) // skip channel-level description
                .map((block) =>
                    block
                        .replace(/<description><!\[CDATA\[/, '')
                        .replace(/\]\]><\/description>/, '')
                        .replace(/<[^>]+>/g, '')   // strip HTML tags
                        .replace(/https?:\/\/\S+/g, '') // strip URLs
                        .replace(/RT @\w+:?/g, '')  // strip retweet prefix
                        .replace(/\s+/g, ' ')
                        .trim()
                )
                .filter((t) => t.length > 10)
                .slice(0, 15);

            if (tweets.length === 0) throw new Error('No tweets parsed from RSS');

            console.log(`[Creator] Fetched ${tweets.length} tweets for @${handle} via ${base}`);
            return tweets;
        } catch (err) {
            console.warn(`[Creator] Nitter ${base} failed for @${handle}: ${err.message}`);
            lastErr = err;
        }
    }

    throw new Error(`All Nitter instances failed for @${handle}: ${lastErr?.message}`);
};

/**
 * Build a simple style profile from sample tweets.
 */
const buildStyleProfile = (tweets) => {
    if (!tweets.length) return {};
    const avgLength = Math.round(tweets.reduce((s, t) => s + t.length, 0) / tweets.length);
    const usesHashtags = tweets.some((t) => /#\w/.test(t));
    const usesEmoji = tweets.some((t) => /\p{Emoji}/u.test(t));
    return { avgLength, usesHashtags, usesEmoji, sampleTweets: tweets.slice(0, 5) };
};

// ─── controllers ────────────────────────────────────────────────────────────

// GET /api/creator — list all saved creators for logged-in user
const getCreators = async (req, res) => {
    try {
        const creators = await CreatorInspiration.find({ userId: req.user._id }).sort({ createdAt: -1 });
        res.json({ success: true, creators });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch creators.' });
    }
};

// POST /api/creator — add a new creator handle
const addCreator = async (req, res) => {
    const { xHandle, label } = req.body;
    if (!xHandle || xHandle.trim().length < 1) {
        return res.status(400).json({ success: false, message: 'X handle is required.' });
    }

    try {
        // Check if already exists for this user
        const existing = await CreatorInspiration.findOne({
            userId: req.user._id,
            xHandle: xHandle.replace(/^@/, '').toLowerCase().trim(),
        });
        if (existing) {
            return res.status(409).json({ success: false, message: 'This creator is already in your list.' });
        }

        const creator = await CreatorInspiration.create({
            userId: req.user._id,
            xHandle: xHandle.replace(/^@/, '').toLowerCase().trim(),
            label: label || '',
        });

        res.status(201).json({ success: true, creator });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to add creator.' });
    }
};

// DELETE /api/creator/:id — remove a creator
const deleteCreator = async (req, res) => {
    try {
        await CreatorInspiration.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
        res.json({ success: true, message: 'Creator removed.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to remove creator.' });
    }
};

// PATCH /api/creator/:id/toggle — toggle autoEnabled
const toggleAuto = async (req, res) => {
    try {
        const creator = await CreatorInspiration.findOne({ _id: req.params.id, userId: req.user._id });
        if (!creator) return res.status(404).json({ success: false, message: 'Creator not found.' });

        creator.autoEnabled = !creator.autoEnabled;
        await creator.save();
        res.json({ success: true, autoEnabled: creator.autoEnabled });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to toggle automation.' });
    }
};

// POST /api/creator/:id/generate — generate + post one tweet inspired by this creator NOW
const generateFromCreator = async (req, res) => {
    try {
        const creator = await CreatorInspiration.findOne({ _id: req.params.id, userId: req.user._id });
        if (!creator) return res.status(404).json({ success: false, message: 'Creator not found.' });

        const user = await User.findById(req.user._id).select('+xAccessToken xTokenExpiry xConnected xUsername');
        if (!user?.xConnected || !user?.xAccessToken) {
            return res.status(400).json({
                success: false,
                message: 'X account not connected. Please connect your X account first.',
                needsXConnect: true,
            });
        }

        const accessToken = decrypt(user.xAccessToken);

        // 1. Fetch creator's recent tweets via Nitter (no X API credits needed)
        let sampleTweets = creator.styleProfile?.sampleTweets || [];
        try {
            sampleTweets = await fetchCreatorTweets(creator.xHandle);
            const profile = buildStyleProfile(sampleTweets);
            creator.styleProfile = { ...creator.styleProfile, ...profile };
            creator.lastFetchedAt = new Date();
            await creator.save();
        } catch (fetchErr) {
            console.warn(`[Creator] Could not fetch tweets for @${creator.xHandle}: ${fetchErr.message}`);
            // If we have cached samples from a previous successful fetch, use them
            if (!sampleTweets.length) {
                return res.status(400).json({
                    success: false,
                    message: `Could not fetch tweets for @${creator.xHandle}. The account may be private or temporarily unavailable.`,
                });
            }
            console.log(`[Creator] Using ${sampleTweets.length} cached tweet samples instead.`);
        }

        // 2. Build a fake "article" from the creator's tweet samples so generatePost can work with it
        const fakeArticle = {
            title: `Style inspiration from @${creator.xHandle}`,
            description: sampleTweets.slice(0, 3).join(' | '),
            source: `@${creator.xHandle}`,
            category: 'general',
            image: null,
        };

        // 3. Build a special system prompt that mimics the creator's style
        const styleHint = sampleTweets.slice(0, 5).map((t, i) => `${i + 1}. "${t}"`).join('\n');

        // 4. Generate content using the style-aware prompt
        const content = await generateCreatorStylePost(styleHint, creator.xHandle, req.body.topic || 'India trending news');

        // 5. Save to DB
        const post = await Post.create({
            userId: req.user._id,
            content,
            sourceArticle: {
                title: `Inspired by @${creator.xHandle}`,
                url: `https://x.com/${creator.xHandle}`,
                category: 'creator-inspired',
                source: `@${creator.xHandle}`,
            },
            status: 'pending',
        });

        // 6. Post to X
        try {
            const tweet = await postTweet(user, content, null);
            await Post.findByIdAndUpdate(post._id, {
                status: 'posted',
                tweetId: tweet.id,
                postedAt: new Date(),
            });
            res.json({ success: true, content, tweetId: tweet.id });
        } catch (postErr) {
            await Post.findByIdAndUpdate(post._id, { status: 'failed', errorMessage: postErr.message });

            if (postErr.name === 'XCreditsDepletedError' || postErr.code === 402) {
                return res.status(402).json({
                    success: false,
                    creditsDepleted: true,
                    message: 'X API write credits depleted. Upgrade to X Basic plan at developer.twitter.com to continue posting.',
                    content,
                });
            }

            res.status(500).json({
                success: false,
                message: `Post generated but tweet failed: ${postErr.message}`,
                content,
            });
        }
    } catch (err) {
        console.error('[Creator] generateFromCreator error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Generate a post that mimics a creator's writing style.
 * Calls Groq directly with a style-aware prompt.
 */
const generateCreatorStylePost = async (styleHint, handle, topic) => {
    const Groq = require('groq-sdk');
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const systemPrompt = `You are a social media ghostwriter. 
Your job is to write an X (Twitter) post about "${topic}" that perfectly mimics the writing style of @${handle}.

Here are real examples of how @${handle} writes:
${styleHint}

RULES:
- Study the tone, vocabulary, sentence structure, punctuation habits, and emoji usage from the examples above
- Write a NEW original post about: ${topic}
- Do NOT copy any sentence from the examples — write completely fresh content
- Match the length and style of the examples
- Write ONLY the post text, nothing else
- Maximum 280 characters
- The post must NOT mention @${handle} or reference that it was inspired by them`;

    const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Write a post about: ${topic}` },
        ],
        max_tokens: 200,
        temperature: 0.8,
    });

    let content = response.choices[0]?.message?.content?.trim() || '';
    content = content.replace(/^["']|["']$/g, '').trim();
    if (content.length > 280) content = content.substring(0, 277) + '...';
    return content;
};

module.exports = { getCreators, addCreator, deleteCreator, toggleAuto, generateFromCreator };
