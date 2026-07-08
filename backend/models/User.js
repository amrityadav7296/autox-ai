const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
            maxlength: [60, 'Name cannot exceed 60 characters'],
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address'],
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: [8, 'Password must be at least 8 characters'],
            select: false,
        },
        role: {
            type: String,
            enum: ['user', 'admin'],
            default: 'user',
        },
        // X (Twitter) OAuth fields
        xUserId: {
            type: String,
            default: null,
        },
        xUsername: {
            type: String,
            default: null,
        },
        xAccessToken: {
            type: String,
            default: null,
            select: false, // encrypted, never returned by default
        },
        xRefreshToken: {
            type: String,
            default: null,
            select: false, // encrypted, never returned by default
        },
        xTokenExpiry: {
            type: Date,
            default: null,
        },
        xConnected: {
            type: Boolean,
            default: false,
        },
        automationEnabled: {
            type: Boolean,
            default: false,
        },
        // Password reset
        resetPasswordToken: {
            type: String,
            select: false,
        },
        resetPasswordExpiry: {
            type: Date,
            select: false,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        lastLogin: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Hash password before save
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    this.password = await bcrypt.hash(this.password, 12);
    next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive fields from JSON output
userSchema.methods.toJSON = function () {
    const obj = this.toObject();
    delete obj.password;
    delete obj.xAccessToken;
    delete obj.xRefreshToken;
    delete obj.resetPasswordToken;
    delete obj.resetPasswordExpiry;
    return obj;
};

module.exports = mongoose.model('User', userSchema);
