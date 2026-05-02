const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const verificationTokenSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    token: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ['forgot-password', 'email-verification', 'phone-verification', 'email-change', 'phone-change', '2fa'],
        required: true
    },
    contact: {
        type: String,
        required: true
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: '10m' } // TTL index: auto-delete document after expiration
    },
    attempts: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

// Hash token before saving
verificationTokenSchema.pre('save', async function (next) {
    if (!this.isModified('token')) return next();

    try {
        const salt = await bcrypt.genSalt(10);
        this.token = await bcrypt.hash(this.token, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Method to compare token
verificationTokenSchema.methods.compareToken = async function (candidateToken) {
    return bcrypt.compare(candidateToken, this.token);
};

// Compound index for quick lookup and preventing multiple active tokens of same type per user
verificationTokenSchema.index({ user: 1, type: 1, token: 1 });

module.exports = mongoose.model('VerificationToken', verificationTokenSchema);
