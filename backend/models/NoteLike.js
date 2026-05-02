const mongoose = require('mongoose');

const noteLikeSchema = new mongoose.Schema({
    note: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Note',
        required: true,
        index: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    likedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Compound unique index to prevent duplicate likes
noteLikeSchema.index({ note: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('NoteLike', noteLikeSchema);
