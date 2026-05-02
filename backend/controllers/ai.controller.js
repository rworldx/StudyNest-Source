const crypto = require('crypto');
let GoogleGenerativeAI = null;
try {
  ({ GoogleGenerativeAI } = require('@google/generative-ai'));
} catch (_e) {
  // no-op; will fallback gracefully without Gemini
}
const { logger } = require('../config/logger');
const AIConversation = require('../models/AIConversation');

// All AI calls go directly to Google Gemini via @google/generative-ai.
// No external AI microservice.

// Helper: Mask API key for safety
const maskKey = (key) => key ? `${key.substring(0, 8)}...${key.substring(key.length - 4)}` : 'NOT_SET';

// In-memory cache for models that return 404/not supported (24h TTL)
const unsupportedModels = new Map();
const UNSUPPORTED_TTL = 24 * 60 * 60 * 1000;

// Helper: Normalize Gemini model names to prevent invalid preview usage
const normalizeModelName = (model, fallback) => {
  if (!model || typeof model !== 'string') return fallback;
  const cleaned = model.trim();
  const isPreview = cleaned.includes('-preview') || cleaned.includes('exp-') || cleaned.includes('-exp');

  if (isPreview) {
    logger.warn(`[AI_CONFIG] Invalid preview model detected: "${cleaned}". Rejecting and falling back to safe default: "${fallback}".`);
    return fallback;
  }
  return cleaned;
};

// Gemini setup
let geminiModel = null;
let imageModel = null;
let genAI = null;

const CHAT_MODEL_NAME = normalizeModelName(process.env.GEMINI_CHAT_MODEL || process.env.GEMINI_MODEL, 'gemini-2.5-flash');
const IMAGE_MODEL_NAME = normalizeModelName(process.env.GEMINI_IMAGE_MODEL, 'gemini-2.0-flash');
const AI_TIMEOUT_MS = 25000;
const TRANSIENT_STATUS_CODES = new Set([408, 502, 503, 504]);
const AI_DEMO_MODE = String(process.env.AI_DEMO_MODE || 'false').toLowerCase() === 'true';

logger.info(`[AI_BOOT] chatModel=${CHAT_MODEL_NAME} | imageModel=${IMAGE_MODEL_NAME} | demoMode=${AI_DEMO_MODE}`);

try {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  if (geminiKey && GoogleGenerativeAI) {
    genAI = new GoogleGenerativeAI(geminiKey);
    geminiModel = genAI.getGenerativeModel({ model: CHAT_MODEL_NAME });
    try {
      imageModel = genAI.getGenerativeModel({
        model: IMAGE_MODEL_NAME,
        generationConfig: { responseModalities: ['Text', 'Image'] }
      });
    } catch (err) {
      console.warn('Image model init failed, defaulting to text-only', err);
    }
    logger.info(`Gemini AI initialized - Chat: ${CHAT_MODEL_NAME}, Images: ${IMAGE_MODEL_NAME}`);
  }
} catch (_e) {
  logger.warn('Gemini initialization failed; falling back to defaults', _e?.message);
}

// Helper: Generate a unique request ID
const generateRequestId = () => crypto.randomUUID ? crypto.randomUUID() : `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// ─── Helpers ────────────────────────────────────────────────────────────

const isImageGenerationRequest = (message) => {
  const imageKeywords = [
    'generate image', 'create image', 'draw', 'make image', 'generate a picture',
    'create a picture', 'make a picture', 'generate an image', 'create an image',
    'show me a', 'visualize', 'illustrate', 'paint', 'sketch', 'design a',
    'generate photo', 'create photo', 'make photo', 'image of', 'picture of',
    'generate flower', 'draw flower', 'create flower', 'generate a flower',
    'flower image', 'make a flower', 'draw a', 'create a', 'generate a'
  ];
  const lowerMessage = message.toLowerCase();
  const hasImageKeyword = imageKeywords.some(keyword => lowerMessage.includes(keyword));
  const explicitImageRequest = /\b(image|picture|photo|drawing|illustration)\b/i.test(message);
  return hasImageKeyword || (explicitImageRequest && /\b(generate|create|make|draw|show)\b/i.test(message));
};

const generateImage = async (prompt) => {
  try {
    if (!genAI) throw new Error('GenAI not initialized');

    logger.info(`🎨 Starting image generation with prompt: "${prompt.substring(0, 100)}..."`);

    const imageModels = [
      'nano-banana-pro',
      'gemini-2.0-flash-exp',
      'gemini-1.5-flash',
      'gemini-1.5-pro',
      'gemini-pro-vision'
    ];

    let imageData = null;
    let textResponse = '';
    let lastError = null;

    for (const modelName of imageModels) {
      try {
        logger.info(`🔄 Trying model: ${modelName}`);

        const imageGenModel = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { responseModalities: ['Text', 'Image'] }
        });

        const result = await imageGenModel.generateContent(prompt);
        const response = result?.response;

        if (response?.candidates?.[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              imageData = { mimeType: part.inlineData.mimeType, data: part.inlineData.data };
              logger.info(`✅ Image data received! MimeType: ${imageData.mimeType}`);
            } else if (part.text) {
              textResponse = part.text;
            }
          }
        }

        if (imageData) {
          logger.info(`🖼️ Successfully generated image with ${modelName}`);
          break;
        }
      } catch (modelError) {
        logger.warn(`⚠️ Model ${modelName} failed:`, modelError?.message);
        lastError = modelError;
      }
    }

    if (!imageData && lastError) throw lastError;

    return { imageData, textResponse };
  } catch (error) {
    logger.error('❌ Image generation error:', error?.message);
    throw error;
  }
};

const extractGeminiText = (result) => {
  try {
    const t = result?.response?.text?.();
    if (typeof t === 'string' && t.trim()) return t.trim();
  } catch (_e) { /* fallback */ }

  try {
    const parts = result?.response?.candidates?.[0]?.content?.parts || [];
    const joined = parts.map(p => p?.text).filter(Boolean).join('\n').trim();
    if (joined) return joined;
  } catch (_e) { /* extraction failed */ }

  return null;
};

const logAiError = (message, err, model = 'unknown', requestId = 'unknown') => {
  const code = err?.code || err?.status || 'AI_INTERNAL_ERROR';
  const errorMsg = err?.message || String(err);
  logger.error(`[AI_ERROR] ${message} | model=${model} | code=${code} | req=${requestId} | msg=${errorMsg}`, {
    requestId, model, code, message: errorMsg, stack: err?.stack
  });
};

const parseRetryAfter = (err) => {
  const msg = String(err?.message || '');
  const match = msg.match(/retry in (\d+)s/i);
  if (match) return parseInt(match[1], 10);

  const retryDelay = err?.response?.headers?.['retry-after'] || err?.headers?.['retry-after'];
  if (retryDelay && !isNaN(retryDelay)) return parseInt(retryDelay, 10);

  return 60;
};

const generateTextWithFallback = async (prompt, timeoutMs = AI_TIMEOUT_MS, requestId = 'unknown') => {
  if (!genAI) return { text: null, modelUsed: null };

  const modelsToTry = [
    CHAT_MODEL_NAME,
    'gemini-2.5-flash',
  ].filter((m, i, self) => m && self.indexOf(m) === i);

  let retriesLeft = 1;

  for (const modelName of modelsToTry) {
    const cachedExpiry = unsupportedModels.get(modelName);
    if (cachedExpiry && Date.now() < cachedExpiry) {
      logger.info(`[AI_SKIP] Skipping ${modelName} (cached as unsupported)`);
      continue;
    }

    const attempt = async () => {
      logger.info(`🤖 Trying chat model: ${modelName}`);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent(prompt, { signal: controller.signal });
        const text = extractGeminiText(result);
        if (text) {
          logger.info(`✅ Success with ${modelName}`);
          return { text, modelUsed: modelName };
        }
      } finally {
        clearTimeout(timer);
      }
      return null;
    };

    try {
      const result = await attempt();
      const reply = String(result?.text || '').trim();

      if (reply) {
        return { text: reply, modelUsed: modelName };
      } else {
        const emptyErr = new Error('AI returned an empty reply');
        emptyErr.code = 'AI_EMPTY_REPLY';
        throw emptyErr;
      }
    } catch (e) {
      const status = e.response?.status || e.status || 500;
      const errorMsg = String(e.message || e);

      if (status === 404 || errorMsg.includes('not found') || errorMsg.includes('not supported') || errorMsg.includes('model is not available')) {
        logger.warn(`[AI_404] Model ${modelName} is unsupported. Caching for 24h.`);
        unsupportedModels.set(modelName, Date.now() + UNSUPPORTED_TTL);
        continue;
      }

      if (status === 429 || errorMsg.includes('429') || errorMsg.includes('quota')) {
        logger.warn(`[AI_RATE_LIMIT] 429 hit on ${modelName}. Stopping immediate fallback to save quota.`);
        const rateLimitErr = new Error('AI_RATE_LIMIT');
        rateLimitErr.status = 429;
        rateLimitErr.retryAfterSeconds = parseRetryAfter(e);
        throw rateLimitErr;
      }

      const isTransient = (err) => {
        const s = err.response?.status || err.status;
        return err.name === 'AbortError' || TRANSIENT_STATUS_CODES.has(s) || err.code === 'AI_EMPTY_REPLY';
      };

      if (retriesLeft > 0 && isTransient(e)) {
        retriesLeft--;
        logger.info(`🔄 Retrying ${modelName} for transient error...`);
        try {
          const result = await attempt();
          const retryReply = String(result?.text || '').trim();
          if (retryReply) return { text: retryReply, modelUsed: modelName };
        } catch (retryErr) {
          logAiError(`Retry of ${modelName} failed`, retryErr, modelName, requestId);
        }
      } else {
        logAiError(`Attempt with ${modelName} failed`, e, modelName, requestId);
      }
    }
  }
  return { text: null, modelUsed: null };
};

// --- In-Memory Cache for AI Context (5 minutes TTL) ---
const aiContextCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function buildAIContextForUser(userId) {
  const cacheKey = userId.toString();
  const cached = aiContextCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
    return cached.data;
  }

  if (aiContextCache.size > 1000) {
    const now = Date.now();
    for (const [k, v] of aiContextCache.entries()) {
      if (now - v.timestamp >= CACHE_TTL_MS) aiContextCache.delete(k);
    }
  }

  try {
    const User = require('../models/User');
    const Session = require('../models/Session');
    const Note = require('../models/Note');
    const PartnerRequest = require('../models/PartnerRequest');
    const WeeklyActivity = require('../models/WeeklyActivity');

    const userSelect = '_id username nickname bio language subjects interests experiences age level learningStyle studyStyle availableTimes location country academicYear department expectedGraduation major university stats preferences isEmailVerified isOnboarded lastSeen blockedUsers';
    const fullUser = await User.findById(userId).select(userSelect).lean();
    if (!fullUser) throw new Error('User not found');

    let currentWeekActivity = null;
    try {
      currentWeekActivity = await WeeklyActivity.getCurrentWeekActivity(userId);
    } catch (_e) { /* ignore */ }

    const [notesCount, sessionsCount, rawPartners] = await Promise.all([
      Note.countDocuments({ author: userId }),
      Session.countDocuments({ 'participants.user': userId }),
      PartnerRequest.find({
        $or: [{ sender: userId }, { receiver: userId }],
        status: 'accepted'
      }).select('sender receiver').lean()
    ]);

    const partnerIds = new Set();
    rawPartners.forEach(p => {
      const otherId = String(p.sender) === String(userId) ? String(p.receiver) : String(p.sender);
      partnerIds.add(otherId);
    });
    const partnersCount = partnerIds.size;

    const contextData = {
      user: {
        id: fullUser._id,
        username: fullUser.username,
        nickname: fullUser.nickname,
        bio: fullUser.bio,
        interests: fullUser.interests || [],
        experiences: fullUser.experiences || '',
        language: fullUser.language || 'en',
        studyProfile: {
          subjects: fullUser.subjects || [],
          learningStyle: fullUser.learningStyle || fullUser.studyStyle,
          studyLevel: fullUser.level,
        },
        academic: {
          university: fullUser.university,
          major: fullUser.major,
          department: fullUser.department,
          academicYear: fullUser.academicYear,
          expectedGraduation: fullUser.expectedGraduation ? new Date(fullUser.expectedGraduation).getFullYear() : undefined,
          age: fullUser.age
        },
        availability: Array.isArray(fullUser.availableTimes)
          ? fullUser.availableTimes.map(t => `${t.day} ${t.startTime}–${t.endTime}`).join(', ')
          : ''
      },
      stats: {
        streak: {
          current: fullUser.stats?.currentStreak || 0,
          longest: fullUser.stats?.longestStreak || 0,
        },
        weeklyActivity: {
          totalMinutes: currentWeekActivity?.totalStudyMinutes || 0,
          dailyMinutes: currentWeekActivity?.dailyStudyMinutes || [0, 0, 0, 0, 0, 0, 0]
        }
      },
      counters: {
        partners: partnersCount,
        studyHours: fullUser.stats?.totalStudyHours || 0,
        sessions: sessionsCount,
        notes: notesCount
      }
    };

    console.log(`[QA] buildAIContextForUser - User: ${userId} | Notes: ${notesCount} | Sessions: ${sessionsCount} | Partners: ${partnersCount}`);

    aiContextCache.set(cacheKey, { timestamp: Date.now(), data: contextData });
    return contextData;

  } catch (err) {
    logger.error('Failed to build AI Context:', err);
    return { error: 'Context unavailable' };
  }
}

async function buildUserProfile(req) {
  try {
    const userContext = await buildAIContextForUser(req.user._id);
    if (userContext.error) throw new Error(userContext.error);

    return {
      fullUser: userContext.user,
      subjects: Array.isArray(userContext.user.studyProfile?.subjects)
        ? userContext.user.studyProfile.subjects.join(', ')
        : 'None provided'
    };
  } catch (err) {
    logger.error('buildUserProfile failed:', err.message);
    return { fullUser: null, subjects: 'None' };
  }
}

function getDemoResponse(message, context = {}, _meetingContext = {}) {
  const msg = (message || '').toLowerCase();
  const nickname = context.user?.nickname || 'Student';

  if (msg.includes('comp387') && (msg.includes('summarize') || msg.includes('plan'))) {
    return {
      reply: `Sure, ${nickname}! Here's a 3-step study plan for **COMP387**:\n\n1. **Review Operating System Fundamentals**: Focus on memory management and process scheduling (30 mins).\n2. **Practice Threading Concepts**: Solve at least 3 problems regarding mutexes and semaphores (45 mins).\n3. **Draft Assignment Summary**: Reflect on the latest lecture notes regarding distributed systems (15 mins).\n\n*(Demo Mode Response)*`,
      provider: 'demo', model: 'demo', isDemo: true
    };
  }

  if (msg.includes('hi') || msg.includes('hello')) {
    return {
      reply: `Hello ${nickname}! I'm StudyNest AI. I'm currently running in **Demo Mode** to ensure a smooth presentation. How can I help you with your subjects like ${(context.user?.studyProfile?.subjects || []).join(', ') || 'your notes'} today?`,
      provider: 'demo', model: 'demo', isDemo: true
    };
  }

  return {
    reply: `I'm currently in **Demo Mode** to ensure reliability during your presentation. I can help you summarize notes, plan study sessions, and answer general questions about your academic progress!`,
    provider: 'demo', model: 'demo', isDemo: true
  };
}

const getDemoTitle = (messages = []) => {
  const firstMsg = messages.find(m => m.role === 'user' || m.type === 'user')?.content || '';
  const words = firstMsg.replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 5);
  return words.length > 0 ? `AI Chat — ${words.join(' ')}` : 'AI Chat Conversation';
};

// ─── Route Handlers ─────────────────────────────────────────────────────

const debugStatus = async (req, res) => {
  const status = {
    timestamp: new Date().toISOString(),
    env: {
      GEMINI_API_KEY: maskKey(process.env.GEMINI_API_KEY),
      GOOGLE_AI_API_KEY: maskKey(process.env.GOOGLE_AI_API_KEY),
      GEMINI_MODEL_ENV: process.env.GEMINI_MODEL || 'NOT_SET (Using Default)',
      GEMINI_IMAGE_MODEL_ENV: process.env.GEMINI_IMAGE_MODEL || 'NOT_SET (Using Default)',
      AI_PROVIDER: 'gemini-direct',
    },
    effective_config: {
      chat_model: geminiModel ? geminiModel.model : 'NOT_INITIALIZED',
      image_model: imageModel ? imageModel.model : 'NOT_INITIALIZED',
    },
    tests: {}
  };

  try {
    if (geminiModel) {
      const result = await geminiModel.generateContent('ping');
      status.tests.gemini = { success: true, response: result.response.text(), model_used: geminiModel.model };
    } else {
      status.tests.gemini = { success: false, error: 'Model not initialized' };
    }
  } catch (e) {
    status.tests.gemini = { success: false, error: e.message, model_used: geminiModel?.model };
  }

  status.tests.specific_models = {};
  const modelsToTest = [
    'gemini-3-flash-preview',
    'gemini-3-pro-preview',
    'gemini-2.5-flash-lite-preview-09-2025',
    'gemini-1.5-flash',
    'gemini-pro'
  ];
  if (genAI) {
    for (const m of modelsToTest) {
      try {
        const model = genAI.getGenerativeModel({ model: m });
        await model.generateContent('ping');
        status.tests.specific_models[m] = { success: true };
      } catch (e) {
        status.tests.specific_models[m] = { success: false, error: e.message };
      }
    }
  }

  status.tests.image_models = {};
  const imageModelsToTest = ['nano-banana-pro', 'gemini-2.0-flash-exp'];
  if (genAI) {
    for (const m of imageModelsToTest) {
      try {
        const model = genAI.getGenerativeModel({ model: m, generationConfig: { responseModalities: ['Text', 'Image'] } });
        await model.generateContent('cat');
        status.tests.image_models[m] = { success: true };
      } catch (e) {
        status.tests.image_models[m] = { success: false, error: e.message };
      }
    }
  }

  res.json(status);
};

const chat = async (req, res) => {
  const requestId = generateRequestId();
  let responded = false;

  const safeRespond = (status, body) => {
    if (responded || res.headersSent) return;
    responded = true;
    return res.status(status).json(body);
  };

  const timeoutTimer = setTimeout(() => {
    safeRespond(504, {
      success: false,
      error: { code: 'AI_TIMEOUT', message: 'AI is taking too long.', requestId }
    });
  }, AI_TIMEOUT_MS + 2000);

  try {
    const { message, meetingContext } = req.body;
    if (!message) {
      clearTimeout(timeoutTimer);
      return safeRespond(400, { success: false, error: { code: 'AI_BAD_REQUEST', message: 'Message is required', requestId } });
    }

    const currentMessage = String(message);
    const userId = req.user._id;

    const userContext = await buildAIContextForUser(userId);

    if (isImageGenerationRequest(currentMessage)) {
      try {
        const { imageData, textResponse } = await generateImage(currentMessage);
        clearTimeout(timeoutTimer);
        if (imageData) {
          return safeRespond(200, {
            success: true,
            data: {
              reply: textResponse || 'Image generated! 🎨',
              image: imageData,
              provider: 'gemini',
              model: IMAGE_MODEL_NAME,
              timestamp: new Date().toISOString(),
              requestId
            }
          });
        }
      } catch (imgErr) {
        logger.warn(`[AI_IMAGE] Failed: ${imgErr.message}`);
      }
    }

    const profile = userContext.user;
    const academic = profile.academic || {};

    const systemInstructions = `You are StudyNest AI, an intelligent and empathetic study assistant.
Your goal is to provide highly personalized assistance based on the user's REAL profile data from MongoDB.

USER IDENTIFIERS:
- Username (canonical): ${profile.username || 'Not provided'}
- Nickname/Display name: ${profile.nickname || 'Not provided'}

USER PROFILE:
- Age: ${academic.age || 'Not specified'}
- Bio: ${profile.bio || 'No bio yet'}
- Interests: ${Array.isArray(profile.interests) ? profile.interests.join(', ') : 'None listed'}
- Experiences: ${profile.experiences || 'None listed'}
- University: ${academic.university || 'Not specified'}
- Major/Dept: ${academic.major || 'N/A'} (${academic.department || 'N/A'})
- Academic Year: ${academic.academicYear || 'Not specified'}
- Expected Graduation: ${academic.expectedGraduation || 'N/A'}
- Availability: ${profile.availability || 'Not provided'}
- Subjects: ${Array.isArray(profile.studyProfile?.subjects) ? profile.studyProfile.subjects.join(', ') : 'None provided'}
- Learning Style: ${profile.studyProfile?.learningStyle || 'Not specified'}

CONTEXT & SNAPSHOT:
- Partners: ${userContext.counters?.partners || 0}
- Study Hours: ${userContext.counters?.studyHours || 0}h
- Sessions: ${userContext.counters?.sessions || 0}
- Notes: ${userContext.counters?.notes || 0}
- Streak: ${userContext.stats?.streak?.current || 0} days
- Weekly Minutes: ${userContext.stats?.weeklyActivity?.totalMinutes || 0}m this week
- Meeting Context: ${JSON.stringify(meetingContext || {})}

RULES:
1. Snapshot: Use "CONTEXT & SNAPSHOT" values for exact numbers. Never guess.
2. Personalization: Use "USER IDENTIFIERS" and "USER PROFILE". If the user asks "what do you know about me?", use their canonical username and nickname.
3. Details: If the user asks for "my last sessions" or "my notes", mention you can see the counts above, but suggest they tell you "fetch my sessions" to see the list.
4. Tone: Academic, helpful, proactive.
`;

    const prompt = `${systemInstructions}\n\nUSER MESSAGE: ${currentMessage}`;

    try {
      let { text, modelUsed } = await generateTextWithFallback(prompt, AI_TIMEOUT_MS, requestId);
      clearTimeout(timeoutTimer);

      if (!text || !text.trim()) {
        text = "I couldn't generate a response this time. Please try again.";
      }

      try {
        await AIConversation.findOneAndUpdate(
          { userId },
          { $push: { messages: { role: 'assistant', content: text, model: modelUsed, requestId } } },
          { upsert: true }
        );
      } catch (dbErr) {
        logger.warn(`[AI_DB] Save failed: ${dbErr.message}`);
      }

      return safeRespond(200, {
        success: true,
        data: { reply: text, provider: 'gemini', model: modelUsed, timestamp: new Date().toISOString(), requestId }
      });

    } catch (apiErr) {
      clearTimeout(timeoutTimer);
      const isQuota = apiErr.status === 429 || apiErr.code === 'AI_RATE_LIMIT';
      const isProvider = apiErr.status >= 500;

      if (AI_DEMO_MODE && (isQuota || isProvider)) {
        const demoData = getDemoResponse(currentMessage, userContext, meetingContext);
        logger.info(`[AI_DEMO] Serving deterministic response for user: ${userId} | Reason: ${isQuota ? 'Quota' : 'Provider Error'}`);
        return safeRespond(200, {
          success: true,
          data: {
            ...demoData,
            timestamp: new Date().toISOString(),
            requestId: `demo_${requestId}`,
            isDemo: true
          }
        });
      }
      throw apiErr;
    }
  } catch (error) {
    clearTimeout(timeoutTimer);
    const status = error.status || error.response?.status || 500;
    const code = error.code || (status === 429 ? 'AI_RATE_LIMIT' : 'AI_INTERNAL');

    logAiError('Chat error', error, 'mixed', requestId);

    return safeRespond(status === 429 ? 429 : (status >= 400 && status < 600 ? status : 500), {
      success: false,
      error: {
        code,
        message: status === 429 ? 'AI is rate-limited.' : (error.message || 'AI request failed.'),
        retryAfterSeconds: error.retryAfterSeconds || 60,
        requestId
      }
    });
  }
};

const generateTitle = async (req, res) => {
  const requestId = generateRequestId();
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'AI_BAD_REQUEST', message: 'Messages required', requestId } });
    }

    const snippet = messages.slice(0, 5).map(m => `${m.role}: ${m.content}`).join('\n');
    const prompt = `Generate a 3-6 word title for this chat (no quotes, no emojis):\n\n${snippet}\n\nTitle:`;

    try {
      const { text } = await generateTextWithFallback(prompt, 10000, requestId);
      if (text) {
        let title = text.replace(/["']/g, '').trim();
        const words = title.split(/\s+/).filter(Boolean);
        if (words.length > 6) title = words.slice(0, 6).join(' ');
        return res.json({ success: true, data: { title, requestId } });
      }
    } catch (_e) {
      if (AI_DEMO_MODE) {
        return res.json({ success: true, data: { title: getDemoTitle(messages), isDemo: true, requestId: `demo_${requestId}` } });
      }
    }
    return res.json({ success: true, data: { title: getDemoTitle(messages), requestId } });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'AI_INTERNAL', message: err.message, requestId } });
  }
};

const studyPlan = async (req, res) => {
  try {
    const { goals } = req.body;

    if (!goals || !Array.isArray(goals)) {
      return res.status(400).json({ success: false, error: { message: 'Goals array is required' } });
    }

    logger.info(`[AI_STUDY_PLAN] path=node-gemini | user=${req.user._id}`);

    const { fullUser, subjects } = await buildUserProfile(req);

    const prompt = `You are StudyNest AI, the intelligent study assistant.

Create a personalized study plan for a student with the following profile:

Subjects: ${subjects}
Level: ${fullUser?.level || 'intermediate'}
Study Style: ${fullUser?.studyStyle || fullUser?.learningStyle || 'visual'}
Goals: ${goals.join(', ')}
University: ${fullUser?.university || 'Not specified'}

Please provide a structured study plan with:
1. Weekly schedule recommendations
2. Study techniques that match their learning style
3. Milestone goals for each subject
4. Suggested resources and materials
5. Tips for staying motivated

Respond in clear, readable format with bullet points and sections. Use emojis for visual appeal. Do NOT respond with JSON.`;

    let text = await generateTextWithFallback(prompt);

    if (text) {
      return res.status(200).json({
        success: true,
        data: {
          created_at: new Date().toISOString(),
          user_id: req.user._id || req.user.id,
          plan: text,
          goals
        }
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        created_at: new Date().toISOString(),
        user_id: req.user._id || req.user.id,
        plan: 'Basic study plan recommendations will be available soon.',
        message: 'AI service temporarily unavailable.',
        goals
      }
    });

  } catch (error) {
    logger.error('Study plan error:', error.message);
    return res.status(200).json({
      success: true,
      data: {
        created_at: new Date().toISOString(),
        user_id: req.user._id || req.user.id,
        plan: 'Basic study plan recommendations will be available soon.',
        message: 'AI service temporarily unavailable.',
        goals: req.body.goals || []
      }
    });
  }
};

const analyzeFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { message: 'No file uploaded' } });
    }

    logger.info(`[AI_ANALYZE_FILE] path=node-gemini | file=${req.file.originalname} | mime=${req.file.mimetype}`);

    if (genAI && req.file.mimetype && req.file.mimetype.startsWith('image/')) {
      try {
        const base64 = req.file.buffer.toString('base64');

        const visionModels = [
          process.env.GEMINI_MODEL,
          'gemini-3-flash-preview',
          'gemini-1.5-flash',
          'gemini-pro'
        ].filter(Boolean);

        let analysisText = null;

        for (const modelName of visionModels) {
          try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent([
              {
                text: `You are StudyNest AI, the in-app study assistant. Analyze this image strictly for study-related insights. Provide: 1) a concise summary (1-2 sentences), 2) 3-5 key topics or concepts you detect, 3) 2-3 suggestions for next steps. Do NOT mention any user other than the current user.`
              },
              {
                inlineData: { mimeType: req.file.mimetype, data: base64 }
              }
            ]);
            analysisText = result?.response?.text?.();
            if (analysisText) break;
          } catch (e) {
            logger.warn(`Vision model ${modelName} failed:`, e?.message);
          }
        }

        if (analysisText) {
          return res.status(200).json({
            success: true,
            data: {
              filename: req.file.originalname,
              type: 'image',
              summary: analysisText,
              key_topics: [],
              suggestions: [],
              timestamp: new Date().toISOString()
            }
          });
        }
      } catch (visionErr) {
        logger.warn('Gemini vision analysis failed:', visionErr?.message);
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        filename: req.file.originalname,
        type: req.file.mimetype || 'document',
        summary: 'File analysis feature is currently being developed. Image files are fully supported.',
        key_topics: [],
        suggestions: ['Upload image files for AI-powered analysis'],
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('File analysis error:', error.message);

    return res.status(200).json({
      success: true,
      data: {
        filename: req.file?.originalname || 'unknown',
        type: req.file?.mimetype || 'document',
        summary: 'File analysis feature is currently being developed.',
        key_topics: [],
        suggestions: ['File analysis will be available soon'],
        timestamp: new Date().toISOString()
      }
    });
  }
};

const calculateMatch = async (req, res) => {
  const { targetUserId } = req.body;

  if (!targetUserId) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_TARGET_USER', message: 'Target user ID is required' } });
  }

  try {
    const User = require('../models/User');
    const currentUser = await User.findById(req.user._id);
    const targetUser = await User.findById(targetUserId);
    if (!currentUser || !targetUser) {
      return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    let percentage = 75;
    let reasoning = 'Rule-based fallback';
    if (geminiModel) {
      const prompt = `Calculate compatibility between these two students for study partnership:\n\nStudent 1:\n- Subjects: ${(currentUser.subjects || []).join(', ')}\n- Learning Style: ${currentUser.learningStyle || currentUser.studyStyle}\n- Study Level: ${currentUser.level || currentUser.studyLevel}\n- University: ${currentUser.university || currentUser.institution || ''}\n- Interests: ${(currentUser.interests || []).join(', ')}\n- Age: ${currentUser.age || ''}\n\nStudent 2:\n- Subjects: ${(targetUser.subjects || []).join(', ')}\n- Learning Style: ${targetUser.learningStyle || targetUser.studyStyle}\n- Study Level: ${targetUser.level || targetUser.studyLevel}\n- University: ${targetUser.university || targetUser.institution || ''}\n- Interests: ${(targetUser.interests || []).join(', ')}\n- Age: ${targetUser.age || ''}\n\nReturn ONLY a number between 50-95 representing their study compatibility percentage.`;
      try {
        const result = await geminiModel.generateContent(prompt);
        const text = result.response.text();
        const match = text.match(/\d+/);
        if (match) {
          percentage = Math.min(95, Math.max(50, parseInt(match[0], 10)));
          reasoning = text;
        }
      } catch (_e) {
        // ignore and use fallback below
      }
    }

    if (!percentage) {
      const subjects1 = new Set(currentUser.subjects || []);
      const subjects2 = new Set(targetUser.subjects || []);
      const common = [...subjects1].filter(s => subjects2.has(s));
      const base = 50 + Math.min(45, common.length * 10);
      percentage = Math.round(base);
    }

    return res.status(200).json({ success: true, percentage, reasoning });
  } catch (e) {
    logger.error('AI matching error:', e.message);
    return res.status(200).json({ success: true, percentage: 75 });
  }
};

const voiceToText = async (req, res) => {
  res.status(200).json({ success: true, text: 'Voice-to-text conversion will be implemented' });
};

const askQuestion = async (req, res) => {
  const { question, _context } = req.body;

  if (!question) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_QUESTION', message: 'Question is required' } });
  }

  res.status(200).json({ success: true, answer: 'AI assistant integration will be implemented to answer your question.' });
};

const testGemini = async (req, res) => {
  try {
    if (!geminiModel) {
      return res.status(500).json({ success: false, error: 'Gemini model not initialized. Check GEMINI_API_KEY.' });
    }
    const result = await geminiModel.generateContent('Hello from StudyNest! Respond with a friendly greeting.');
    const text = result?.response?.text?.() || 'No response text';
    return res.status(200).json({ success: true, message: 'Gemini API working!', response: text });
  } catch (error) {
    logger.error('Gemini test failed:', error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
  debugStatus,
  chat,
  generateTitle,
  studyPlan,
  analyzeFile,
  calculateMatch,
  voiceToText,
  askQuestion,
  testGemini,
};
