const mongoose = require('mongoose');

const LoginSessionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    deviceId: {
        type: String,
        required: true,
        index: true,
        description: 'Frontend generated persistent unique device identifier'
    },
    ipAddress: {
        type: String,
        required: true
    },
    userAgent: {
        type: String,
        required: true
    },
    location: {
        country: String,
        city: String,
        region: String,
        timezone: String,
        latitude: Number,
        longitude: Number
    },
    device: {
        deviceType: { type: String, default: 'Unknown' }, // mobile / desktop / tablet
        os: { type: String, default: 'Unknown' },
        browser: { type: String, default: 'Unknown' },
        deviceName: { type: String, default: 'Unknown Device' }
    },
    isTrusted: {
        type: Boolean,
        default: false
    },
    isCurrent: {
        type: Boolean,
        default: true
    },
    lastActiveAt: {
        type: Date,
        default: Date.now
    },
    isActive: {
        type: Boolean,
        default: true
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 } // TTL index
    }
}, {
    timestamps: true
});

// Index to find specific devicess quickly and scale efficiently
LoginSessionSchema.index({ userId: 1, deviceId: 1 });

module.exports = mongoose.model('LoginSession', LoginSessionSchema);
