const Groq = require('groq-sdk');

let groq;

const getClient = () => {
    if (!groq) {
        if (!process.env.GROQ_API_KEY) {
            throw new Error('GROQ_API_KEY not configured in .env');
        }
        groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    }
    return groq;
};

const LANGUAGE_NAMES = {
    en: 'English',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    pt: 'Portuguese',
    ja: 'Japanese',
    ar: 'Arabic',
    hi: 'Hindi',
};

const TONE_INSTRUCTIONS = {
    neutral: 'neutral, balanced, and objective',
    professional: 'professional and authoritative',
    casual: 'casual, conversational, and engaging',
    analytical: 'analytical and data-driven with insights',
};

/**
 * Generate an X post from a news article using Groq (llama-3.3-70b)
 */
const generatePost = async (article, options = {}) => {
    const {
        language = 'en',
        includeHashtags = true,
        tone = 'neutral',
        maxRetries = 2,
    } = options;

    const client = getClient();
    const langName = LANGUAGE_NAMES[language] || 'English';
    const toneDesc = TONE_INSTRUCTIONS[tone] || 'neutral';
    const isHindi = language === 'hi';

    const hashtagInstruction = includeHashtags
        ? isHindi
            ? 'अंत में 2-3 प्रासंगिक हिंदी हैशटैग जोड़ें (जैसे #भारत #ताजाखबर)।'
            : 'Add 2-3 relevant trending hashtags at the end.'
        : isHindi
            ? 'कोई भी हैशटैग मत जोड़ें।'
            : 'Do NOT include any hashtags.';

    const systemPrompt = isHindi
        ? `आप X (Twitter) के लिए एक विशेषज्ञ सोशल मीडिया कंटेंट राइटर हैं जो भारतीय दर्शकों के लिए लिखते हैं।
आपकी पोस्ट ${toneDesc}, तथ्यात्मक और अत्यधिक आकर्षक होती हैं।
नियम:
- केवल पोस्ट का टेक्स्ट लिखें, कुछ और नहीं (कोई उद्धरण नहीं, कोई स्पष्टीकरण नहीं)
- पोस्ट बिल्कुल 250 से 275 अक्षरों (characters) के बीच होनी चाहिए — X की 280 char लिमिट को अधिकतम उपयोग करें
- पूरी जानकारी दें: क्या हुआ, कहाँ हुआ, क्यों महत्वपूर्ण है
- पूरी पोस्ट हिंदी में लिखें (देवनागरी लिपि में)
- ${hashtagInstruction}
- 1-2 इमोजी जरूर जोड़ें जो पोस्ट को आकर्षक बनाएं
- कोई भी तथ्य न बनाएं — केवल लेख पर आधारित रहें
- भारतीय संदर्भ और दृष्टिकोण को प्राथमिकता दें
- पाठक को पोस्ट पढ़कर पूरी खबर समझ आनी चाहिए`
        : `You are an expert social media content writer for X (Twitter).
Your posts are ${toneDesc}, detailed, factual, and highly engaging.
RULES:
- Write ONLY the post text, nothing else
- Use MAXIMUM space — write between 250 and 275 characters (X allows 280)
- Include: what happened, where, why it matters — give full context
- Write in ${langName}
- ${hashtagInstruction}
- Use 1-2 relevant emojis to make it engaging
- Do NOT make up facts — base strictly on the article
- Reader should understand the full story from your post alone`;

    const userPrompt = isHindi
        ? `इस समाचार लेख के आधार पर एक X पोस्ट बनाएं। पोस्ट हिंदी में लिखें और भारतीय दर्शकों के लिए प्रासंगिक बनाएं:

शीर्षक: ${article.title}
विवरण: ${article.description}
स्रोत: ${article.source}
श्रेणी: ${article.category}

अब X पोस्ट लिखें:`
        : `Create an X post based on this news article:

Title: ${article.title}
Description: ${article.description}
Source: ${article.source}
Category: ${article.category}

Write the X post now:`;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            const response = await client.chat.completions.create({
                model: 'llama-3.3-70b-versatile',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
                max_tokens: 400,
                temperature: 0.75,
            });

            let content = response.choices[0]?.message?.content?.trim();

            if (!content) {
                throw new Error('Empty response from Groq');
            }

            // Strip common prefixes the model sometimes adds (English and Hindi)
            content = content
                .replace(/^(here('s| is) (your |the )?(x |tweet )?post:?\s*)/i, '')
                .replace(/^(यहाँ|यहां) (आपकी|आपका) (X |ट्वीट )?पोस्ट (है|हैं):?\s*/i, '')
                .replace(/^["']|["']$/g, '')
                .trim();

            // Enforce 280 character hard limit for X
            if (content.length > 280) {
                // Trim at last space before 277 to avoid cutting a word
                content = content.substring(0, 277);
                const lastSpace = content.lastIndexOf(' ');
                if (lastSpace > 200) content = content.substring(0, lastSpace);
                content = content.trimEnd() + '…';
            }

            // Retry if content is too short (under 100 chars means AI didn't expand enough)
            if (content.length < 100 && attempt < maxRetries) {
                console.warn(`[AIService] Content too short (${content.length} chars), retrying...`);
                continue;
            }

            return content;
        } catch (err) {
            console.error(`[AIService] Groq attempt ${attempt + 1} failed:`, err.message);
            if (attempt === maxRetries) {
                throw new Error(`AI content generation failed: ${err.message}`);
            }
            await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
    }
};

/**
 * Check if two posts are too similar (deduplication)
 * Works for both Latin-script and Devanagari (Hindi) text
 */
const isTooSimilar = (content1, content2) => {
    if (!content1 || !content2) return false;
    // Remove punctuation but keep Devanagari + Latin characters and spaces
    const clean = (s) => s.toLowerCase().replace(/[^\u0900-\u097Fa-z0-9\s]/g, '').trim();
    const words1 = new Set(clean(content1).split(/\s+/).filter(Boolean));
    const words2 = new Set(clean(content2).split(/\s+/).filter(Boolean));
    const intersection = [...words1].filter((w) => words2.has(w)).length;
    const union = new Set([...words1, ...words2]).size;
    return union > 0 && intersection / union > 0.7;
};

module.exports = { generatePost, isTooSimilar };
