const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

router.get('/qa', (req, res) => {
    const token = req.headers['x-qa-admin-token'] || req.query.token;
    if (!process.env.QA_ADMIN_TOKEN || token !== process.env.QA_ADMIN_TOKEN) {
        return res.status(401).json({ error: 'Unauthorized QA access' });
    }

    const diagnostics = {
        serverTime: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        db: {
            readyState: mongoose.connection.readyState,
            host: mongoose.connection.host || 'unknown',
        },
        aiConfig: {
            chatModel: process.env.GEMINI_CHAT_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            imageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-2.0-flash',
        },
        rateLimits: {
            windowMs: 15 * 60 * 1000,
            maxGeneral: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '1000', 10),
        }
    };

    res.json({ success: true, diagnostics });
});

module.exports = router;
