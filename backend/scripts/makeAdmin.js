/**
 * One-time script to promote a user to admin
 * Usage: node scripts/makeAdmin.js your@email.com
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const email = process.argv[2];

if (!email) {
    console.error('Usage: node scripts/makeAdmin.js your@email.com');
    process.exit(1);
}

(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    const user = await User.findOneAndUpdate(
        { email: email.toLowerCase() },
        { $set: { role: 'admin' } },
        { new: true }
    );

    if (!user) {
        console.error(`❌ No user found with email: ${email}`);
    } else {
        console.log(`✅ ${user.name} (${user.email}) is now an admin.`);
    }

    await mongoose.disconnect();
    process.exit(0);
})();
