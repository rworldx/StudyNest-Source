const mongoose = require('mongoose');

const noteViewSchema = new mongoose.Schema({
    note: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Note',
        required: true
    },
    viewer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    viewedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Ensure a user can only have one view record per note
noteViewSchema.index({ note: 1, viewer: 1 }, { unique: true });
// Index for cleaning up or analytics
noteViewSchema.index({ viewedAt: -1 });

module.exports = mongoose.model('NoteView', noteViewSchema);
