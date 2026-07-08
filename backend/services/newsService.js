const axios = require('axios');

const NEWS_API_KEY = process.env.NEWS_API_KEY;
const GNEWS_API_KEY = process.env.GNEWS_API_KEY;

const NEWS_API_BASE = 'https://newsapi.org/v2';
const GNEWS_BASE = 'https://gnews.io/api/v4';

// GNews topic mapping
const GNEWS_TOPIC_MAP = {
    politics: 'nation',
    business: 'business',
    technology: 'technology',
    sports: 'sports',
    entertainment: 'entertainment',
    health: 'health',
    general: 'breaking-news',
};

// State-level + category keyword pool for NewsAPI /everything
// Each entry rotates so every fetch picks a different state/topic
const INDIA_STATE_KEYWORDS = [
    // Major states
    'Bihar news today',
    'Uttar Pradesh UP news today',
    'Delhi news today',
    'Maharashtra Mumbai news today',
    'Rajasthan news today',
    'Madhya Pradesh news today',
    'Gujarat news today',
    'West Bengal Kolkata news today',
    'Karnataka Bengaluru news today',
    'Tamil Nadu Chennai news today',
    'Kerala news today',
    'Haryana news today',
    'Punjab news today',
    'Jharkhand news today',
    'Odisha news today',
    'Chhattisgarh news today',
    'Assam news today',
    'Telangana Hyderabad news today',
    'Andhra Pradesh news today',
    'Uttarakhand news today',
    // General trending India
    'India trending news today',
    'India breaking news',
    'India politics today',
    'India crime news today',
    'India accident news today',
    'India government news today',
    'India Modi BJP Congress news',
    'India cricket today',
    'India economy today',
    'India weather flood disaster',
];

// How many keyword slots to pick per fetch cycle (keeps requests reasonable)
const KEYWORDS_PER_FETCH = 5;

/**
 * Pick a rotating slice of keywords based on current time
 * so each scheduler tick gets a different set of state news
 */
const getRotatingKeywords = () => {
    const slot = Math.floor(Date.now() / 60000) % Math.ceil(INDIA_STATE_KEYWORDS.length / KEYWORDS_PER_FETCH);
    const start = slot * KEYWORDS_PER_FETCH;
    return INDIA_STATE_KEYWORDS.slice(start, start + KEYWORDS_PER_FETCH);
};

/**
 * Fetch from GNews API — supports country=in natively (free plan: 100 req/day)
 */
const fetchFromGNews = async (categories, language) => {
    if (!GNEWS_API_KEY) return [];

    const articles = [];
    const lang = language === 'hi' ? 'hi' : language;

    for (const category of categories) {
        try {
            const topic = GNEWS_TOPIC_MAP[category] || 'breaking-news';

            const response = await axios.get(`${GNEWS_BASE}/top-headlines`, {
                params: {
                    topic,
                    country: 'in',
                    lang,
                    max: 10,
                    apikey: GNEWS_API_KEY,
                },
                timeout: 8000,
            });

            if (response.data?.articles) {
                const valid = response.data.articles
                    .filter((a) => a.title && a.description)
                    .map((a) => ({
                        title: a.title,
                        description: a.description,
                        url: a.url,
                        image: a.image || null,
                        source: a.source?.name || 'GNews',
                        category,
                        publishedAt: a.publishedAt,
                    }));
                articles.push(...valid);
            }
        } catch (err) {
            console.error(`[NewsService/GNews] Failed for ${category}:`, err.message);
        }
    }

    return articles;
};

/**
 * Fallback: NewsAPI /everything searching state-wise Indian news
 * Rotates through Bihar, UP, Delhi, Maharashtra etc. on each tick
 */
const fetchFromNewsAPIEverything = async () => {
    if (!NEWS_API_KEY) return [];

    const articles = [];
    const keywords = getRotatingKeywords();

    console.log(`[NewsService/NewsAPI] Searching state keywords: ${keywords.join(' | ')}`);

    for (const query of keywords) {
        try {
            const response = await axios.get(`${NEWS_API_BASE}/everything`, {
                params: {
                    q: query,
                    language: 'en',
                    sortBy: 'publishedAt',
                    pageSize: 5,
                    apiKey: NEWS_API_KEY,
                },
                timeout: 8000,
            });

            if (response.data?.articles) {
                const valid = response.data.articles
                    .filter((a) => a.title && a.description && !a.title.includes('[Removed]'))
                    .map((a) => ({
                        title: a.title,
                        description: a.description,
                        url: a.url,
                        image: a.urlToImage || null,
                        source: a.source?.name || 'NewsAPI',
                        category: 'general',
                        publishedAt: a.publishedAt,
                    }));
                articles.push(...valid);
            }
        } catch (err) {
            console.error(`[NewsService/NewsAPI] Failed for "${query}":`, err.message);
        }
    }

    return articles;
};

/**
 * Main fetch — GNews primary (country=in), NewsAPI state-keyword fallback
 * No deduplication — always returns latest trending Indian news
 */
const fetchNews = async (categories = ['general'], language = 'en') => {
    console.log(`[NewsService] Fetching Indian news — categories: ${categories.join(', ')}, lang: ${language}`);

    let articles = await fetchFromGNews(categories, language);
    console.log(`[NewsService] GNews returned ${articles.length} article(s)`);

    if (articles.length === 0) {
        console.log(`[NewsService] Falling back to NewsAPI state-wise search...`);
        articles = await fetchFromNewsAPIEverything();
        console.log(`[NewsService] NewsAPI fallback returned ${articles.length} article(s)`);
    }

    return articles;
};

/**
 * Get articles for a user — NO deduplication, always fresh trending India news
 */
const getArticlesForUser = async (userId, categories, language = 'en') => {
    return fetchNews(categories, language);
};

module.exports = { fetchNews, getArticlesForUser };
