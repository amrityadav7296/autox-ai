/**
 * Test script to verify X OAuth 2.0 credentials
 * Usage: node scripts/testXAuth.js
 */
require('dotenv').config();
const { TwitterApi } = require('twitter-api-v2');

const clientId = process.env.X_CLIENT_ID;
const clientSecret = process.env.X_CLIENT_SECRET;
const callbackUrl = process.env.X_CALLBACK_URL;

console.log('\n🔍 Checking X OAuth 2.0 configuration...\n');
console.log('Client ID     :', clientId ? `${clientId.substring(0, 8)}...` : '❌ MISSING');
console.log('Client Secret :', clientSecret ? `${clientSecret.substring(0, 8)}...` : '❌ MISSING');
console.log('Callback URL  :', callbackUrl || '❌ MISSING');

if (!clientId || !clientSecret) {
    console.log('\n❌ Missing credentials. Add X_CLIENT_ID and X_CLIENT_SECRET to .env\n');
    process.exit(1);
}

try {
    const client = new TwitterApi({ clientId, clientSecret });
    const { url, codeVerifier, state } = client.generateOAuth2AuthLink(callbackUrl, {
        scope: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    });
    console.log('\n✅ OAuth 2.0 URL generated successfully!');
    console.log('\nTest this URL in your browser:');
    console.log(url);
    console.log('\nIf it opens an X login page — your credentials are correct.');
    console.log('If you get an error on X — the Client ID is wrong or callback URL is not registered.\n');
} catch (err) {
    console.log('\n❌ Failed to generate auth URL:', err.message);
    console.log('Your credentials may be API Key/Secret (v1.1) instead of OAuth 2.0 Client ID/Secret.\n');
}
