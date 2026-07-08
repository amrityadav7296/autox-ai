const cron = require('node-cron');
const User = require('../models/User');
const Settings = require('../models/Settings');
const Post = require('../models/Post');
const { getArticlesForUser } = require('./newsService');
const { generatePost } = require('./aiService');
const { postTweet } = require('./xService');

let schedulerStarted = false;

/**
 * Process a single user's automation — fully verbose
 */
const processUserAutomation = async (user, settings) => {
    const uid = user._id;
    console.log(`\n[Scheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`[Scheduler] Processing user: ${uid}`);
    console.log(`[Scheduler] X Username : @${user.xUsername}`);
    console.log(`[Scheduler] Categories : ${settings.categories.join(', ')}`);
    console.log(`[Scheduler] Language   : ${settings.language}`);
    console.log(`[Scheduler] Hashtags   : ${settings.includeHashtags}`);
    console.log(`[Scheduler] Tone       : ${settings.tone}`);

    try {
        // 1. Fetch news articles
        console.log(`[Scheduler] STEP 1 → Fetching news articles...`);
        const articles = await getArticlesForUser(uid, settings.categories, settings.language);
        console.log(`[Scheduler]   Found ${articles.length} unique article(s)`);

        if (!articles.length) {
            console.log(`[Scheduler] ⚠️  No new articles available. Skipping.`);
            return { skipped: 'no_articles' };
        }

        // 2. Check daily post limit
        console.log(`[Scheduler] STEP 2 → Checking daily post count...`);
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const todayPostCount = await Post.countDocuments({
            userId: uid,
            status: 'posted',
            createdAt: { $gte: todayStart },
        });
        console.log(`[Scheduler]   Posts today: ${todayPostCount} / ${settings.postsPerDay}`);

        if (todayPostCount >= settings.postsPerDay) {
            console.log(`[Scheduler] ⚠️  Daily limit reached. Skipping.`);
            return { skipped: 'daily_limit' };
        }

        // 3. Pick article
        const article = articles[Math.floor(Math.random() * Math.min(5, articles.length))];
        console.log(`[Scheduler] STEP 3 → Selected article: "${article.title}"`);

        // 4. Generate AI content
        console.log(`[Scheduler] STEP 4 → Generating AI content with OpenAI...`);
        let content;
        try {
            content = await generatePost(article, {
                language: settings.language,
                includeHashtags: settings.includeHashtags,
                tone: settings.tone,
            });
            console.log(`[Scheduler]   Generated (${content.length} chars): "${content}"`);
        } catch (aiErr) {
            console.error(`[Scheduler] ❌ AI generation failed:`, aiErr.message);
            return { error: 'ai_failed', detail: aiErr.message };
        }

        // 5. Deduplication check — skipped, always post trending Indian news
        console.log(`[Scheduler] STEP 5 → Skipping deduplication (trending India mode).`);

        // 6. Save post record
        console.log(`[Scheduler] STEP 6 → Saving post record to DB...`);
        const post = await Post.create({
            userId: uid,
            content,
            sourceArticle: {
                title: article.title,
                url: article.url,
                image: article.image || null,
                category: article.category,
                source: article.source,
            },
            status: 'pending',
        });
        console.log(`[Scheduler]   Post DB ID: ${post._id}`);

        // 7. Post to X
        console.log(`[Scheduler] STEP 7 → Posting to X API...${article.image ? ' (with image)' : ''}`);
        try {
            const tweet = await postTweet(user, content, article.image || null);
            await Post.findByIdAndUpdate(post._id, {
                status: 'posted',
                tweetId: tweet.id,
                postedAt: new Date(),
            });
            console.log(`[Scheduler] ✅ SUCCESS! Tweet ID: ${tweet.id}`);
            console.log(`[Scheduler]   View at: https://x.com/${user.xUsername}/status/${tweet.id}`);
            return { success: true, tweetId: tweet.id };
        } catch (postErr) {
            console.error(`[Scheduler] ❌ X API post failed:`, postErr.message);
            if (postErr.data) {
                console.error(`[Scheduler]   X API error data:`, JSON.stringify(postErr.data, null, 2));
            }

            // If credits are depleted, pause automation to stop wasting cycles
            if (postErr.name === 'XCreditsDepletedError' || postErr.code === 402) {
                console.error(`[Scheduler] 🚫 X API credits depleted — pausing automation for user ${uid}`);
                await User.findByIdAndUpdate(uid, { automationEnabled: false });
                await Post.findByIdAndUpdate(post._id, {
                    status: 'failed',
                    errorMessage: 'X API credits depleted. Automation paused. Upgrade your X developer plan.',
                });
                return { error: 'credits_depleted' };
            }

            await Post.findByIdAndUpdate(post._id, {
                status: 'failed',
                errorMessage: postErr.message,
                retryCount: 1,
            });
            return { error: 'x_post_failed', detail: postErr.message };
        }
    } catch (err) {
        console.error(`[Scheduler] ❌ Unexpected error:`, err.message);
        console.error(err.stack);
        return { error: 'unexpected', detail: err.message };
    }
};

/**
 * Retry failed posts (up to 3 attempts)
 */
const retryFailedPosts = async () => {
    const failedPosts = await Post.find({
        status: 'failed',
        retryCount: { $lt: 3 },
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    })
        .populate('userId', '+xAccessToken +xRefreshToken xTokenExpiry xConnected automationEnabled xUsername')
        .limit(10);

    if (failedPosts.length > 0) {
        console.log(`[Retry] Found ${failedPosts.length} failed post(s) to retry...`);
    }

    for (const post of failedPosts) {
        const user = post.userId;
        if (!user?.xConnected || !user?.automationEnabled) continue;

        try {
            const tweet = await postTweet(user, post.content);
            await Post.findByIdAndUpdate(post._id, {
                status: 'posted',
                tweetId: tweet.id,
                postedAt: new Date(),
            });
            console.log(`[Retry] ✅ Retried tweet ${tweet.id} for @${user.xUsername}`);
        } catch (err) {
            const newCount = post.retryCount + 1;
            await Post.findByIdAndUpdate(post._id, {
                retryCount: newCount,
                errorMessage: err.message,
            });
            console.error(`[Retry] ❌ Retry ${newCount}/3 failed for post ${post._id}: ${err.message}`);
        }
    }
};

/**
 * Main scheduler job — runs every minute
 */
const runAutomationJob = async () => {
    const now = new Date().toISOString();
    console.log(`\n[Scheduler] ⏰ Job tick at ${now}`);

    try {
        const users = await User.find({
            automationEnabled: true,
            xConnected: true,
            isActive: true,
        }).select('+xAccessToken +xRefreshToken xTokenExpiry xUserId xUsername');

        if (users.length === 0) {
            console.log(`[Scheduler] No users with automation enabled.`);
            return;
        }

        console.log(`[Scheduler] ${users.length} user(s) have automation enabled.`);

        for (const user of users) {
            const settings = await Settings.findOne({ userId: user._id });
            if (!settings) {
                console.log(`[Scheduler] ⚠️  No settings found for user ${user._id}. Skipping.`);
                continue;
            }

            // Check posting interval
            const lastPost = await Post.findOne({ userId: user._id, status: 'posted' })
                .sort({ postedAt: -1 })
                .lean();

            if (lastPost?.postedAt) {
                const minutesSince = (Date.now() - new Date(lastPost.postedAt).getTime()) / 60000;
                const due = minutesSince >= settings.postingInterval;
                console.log(`[Scheduler] @${user.xUsername} — last post ${minutesSince.toFixed(1)} min ago, interval ${settings.postingInterval} min → ${due ? 'DUE ✓' : 'not yet'}`);
                if (!due) continue;
            } else {
                console.log(`[Scheduler] @${user.xUsername} — no previous posts, posting now.`);
            }

            await processUserAutomation(user, settings);
        }

        await retryFailedPosts();
    } catch (err) {
        console.error('[Scheduler] ❌ Job-level error:', err.message);
        console.error(err.stack);
    }
};

/**
 * Start the cron scheduler
 */
const startScheduler = () => {
    if (schedulerStarted) return;
    schedulerStarted = true;

    cron.schedule('* * * * *', runAutomationJob, {
        scheduled: true,
        timezone: 'UTC',
    });

    console.log('⏰ Automation scheduler started (every 1 minute)');
};

/**
 * Manually trigger automation for a specific user
 */
const triggerForUser = async (userId) => {
    console.log(`[ManualTrigger] Triggered for user: ${userId}`);

    const user = await User.findById(userId)
        .select('+xAccessToken +xRefreshToken xTokenExpiry xUserId xUsername xConnected automationEnabled');

    if (!user) throw new Error('User not found');
    if (!user.xConnected) throw new Error('X account not connected');
    if (!user.xAccessToken) throw new Error('No X access token stored');

    const settings = await Settings.findOne({ userId });
    if (!settings) throw new Error('Settings not configured');

    const result = await processUserAutomation(user, settings);
    return result;
};

/**
 * Debug: get full status for a user (used by /api/automation/debug endpoint)
 */
const getDebugStatus = async (userId) => {
    const user = await User.findById(userId)
        .select('+xAccessToken +xRefreshToken xTokenExpiry xUserId xUsername xConnected automationEnabled isActive');

    const settings = await Settings.findOne({ userId });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [todayCount, lastPosted, totalFailed, recentPosts] = await Promise.all([
        Post.countDocuments({ userId, status: 'posted', createdAt: { $gte: todayStart } }),
        Post.findOne({ userId, status: 'posted' }).sort({ postedAt: -1 }).lean(),
        Post.countDocuments({ userId, status: 'failed' }),
        Post.find({ userId }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const minutesSinceLast = lastPosted?.postedAt
        ? ((Date.now() - new Date(lastPosted.postedAt).getTime()) / 60000).toFixed(1)
        : null;

    return {
        user: {
            id: user?._id,
            xUsername: user?.xUsername,
            xConnected: user?.xConnected,
            automationEnabled: user?.automationEnabled,
            isActive: user?.isActive,
            hasAccessToken: !!user?.xAccessToken,
            tokenExpiry: user?.xTokenExpiry,
        },
        settings: settings
            ? {
                categories: settings.categories,
                postsPerDay: settings.postsPerDay,
                postingInterval: settings.postingInterval,
                language: settings.language,
                includeHashtags: settings.includeHashtags,
                tone: settings.tone,
            }
            : null,
        postStats: {
            todayPosted: todayCount,
            dailyLimit: settings?.postsPerDay,
            limitReached: todayCount >= (settings?.postsPerDay || 0),
            totalFailed,
            minutesSinceLastPost: minutesSinceLast,
            nextPostDueIn: minutesSinceLast
                ? Math.max(0, settings?.postingInterval - minutesSinceLast).toFixed(1) + ' min'
                : 'now',
        },
        recentPosts: recentPosts.map((p) => ({
            status: p.status,
            tweetId: p.tweetId,
            errorMessage: p.errorMessage,
            content: p.content?.substring(0, 80) + '...',
            createdAt: p.createdAt,
        })),
    };
};

module.exports = { startScheduler, runAutomationJob, triggerForUser, getDebugStatus };
