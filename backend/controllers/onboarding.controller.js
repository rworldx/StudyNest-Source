/**
 * Onboarding Controller — initiate, google initiate, step, complete, status, check-username
 *
 * Extracted from routes/onboarding.js. Route definitions stay in onboarding.js;
 * this file owns the handler logic only.
 */

const PendingRegistration = require('../models/PendingRegistration');
const User = require('../models/User');
const { generateOnboardingToken, generateAccessToken, generateRefreshToken } = require('../services/tokenService');
const loginActivityService = require('../services/loginActivityService');

// ── Handlers ──

/**
 * POST /api/onboarding/initiate
 */
async function initiate(req, res) {
  try {
    const { email, password } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: { code: 'EMAIL_EXISTS', message: 'Email already registered' }
      });
    }

    let pending = await PendingRegistration.findOne({ email: email.toLowerCase() });
    if (pending) {
      pending.passwordHash = password;
      pending.provider = 'password';
      pending.emailVerified = false;
      pending.completedSteps = [];
      pending.draft = {};
      pending.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await pending.save();
    } else {
      pending = await PendingRegistration.create({
        email: email.toLowerCase(),
        provider: 'password',
        passwordHash: password,
        emailVerified: false,
      });
    }

    const onboardingToken = generateOnboardingToken(pending._id);

    res.status(201).json({
      success: true,
      message: 'Registration initiated',
      data: {
        onboardingToken,
        pendingId: pending._id,
        completedSteps: pending.completedSteps,
      }
    });
  } catch (error) {
    console.error('Onboarding initiate error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INITIATE_ERROR', message: 'Failed to initiate registration' }
    });
  }
}

/**
 * POST /api/onboarding/google/initiate
 */
async function googleInitiate(req, res) {
  try {
    const { token: idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_TOKEN', message: 'Google ID Token is required' }
      });
    }

    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
    } catch (verifyError) {
      console.error('Google ID Token verification failed:', verifyError.message);
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid Google ID Token' }
      });
    }

    const payload = ticket.getPayload();
    const { email, name, picture, sub: googleSub, email_verified } = payload;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_DATA', message: 'Email not found in Google token' }
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
    if (existingUser) {
      if (!existingUser.googleId) {
        existingUser.googleId = googleSub;
        existingUser.isEmailVerified = true;
        await existingUser.save();
      }

      if (!existingUser.isOnboarded) {
        let pending = await PendingRegistration.findOne({ email: email.toLowerCase() });
        if (!pending) {
          pending = await PendingRegistration.create({
            email: email.toLowerCase(),
            provider: 'google',
            googleSub,
            googleProfile: { name, picture },
            emailVerified: email_verified === true,
          });
        }
        const onboardingToken = generateOnboardingToken(pending._id);
        return res.json({
          success: true,
          message: 'Onboarding required',
          data: {
            onboardingToken,
            pendingId: pending._id,
            completedSteps: pending.completedSteps,
            isNewUser: false,
            needsOnboarding: true,
          }
        });
      }

      existingUser.lastLogin = new Date();
      await existingUser.save({ validateBeforeSave: false });

      const ip = loginActivityService.getClientIP(req);
      const userAgent = req.headers['user-agent'];
      const deviceId = req.body.deviceId;
      const io = req.app.get('io');
      const { session } = await loginActivityService.recordSession(existingUser._id, ip, userAgent, deviceId, io);

      const jwtToken = generateAccessToken(existingUser._id, session ? session._id : null);
      const refreshToken = generateRefreshToken(existingUser._id, session ? session._id : null);

      return res.json({
        success: true,
        message: 'Google login successful',
        data: {
          token: jwtToken,
          refreshToken,
          user: {
            id: existingUser._id,
            username: existingUser.username,
            email: existingUser.email,
            nickname: existingUser.nickname,
            profileImage: existingUser.profileImage,
            isEmailVerified: existingUser.isEmailVerified,
            isOnboarded: existingUser.isOnboarded,
          },
          isNewUser: false,
        }
      });
    }

    let pending = await PendingRegistration.findOne({ email: email.toLowerCase() });
    if (pending) {
      pending.provider = 'google';
      pending.googleSub = googleSub;
      pending.googleProfile = { name, picture };
      pending.emailVerified = email_verified === true;
      pending.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await pending.save();
    } else {
      pending = await PendingRegistration.create({
        email: email.toLowerCase(),
        provider: 'google',
        googleSub,
        googleProfile: { name, picture },
        emailVerified: email_verified === true,
      });
    }

    const onboardingToken = generateOnboardingToken(pending._id);

    res.status(201).json({
      success: true,
      message: 'Google registration initiated',
      data: {
        onboardingToken,
        pendingId: pending._id,
        completedSteps: pending.completedSteps,
        isNewUser: true,
        needsOnboarding: true,
        googleProfile: { name, picture },
      }
    });
  } catch (error) {
    console.error('Google onboarding initiate error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'GOOGLE_INITIATE_ERROR', message: 'Failed to initiate Google registration' }
    });
  }
}

/**
 * PATCH /api/onboarding/step/:n
 */
async function step(req, res) {
  try {
    const stepNum = parseInt(req.params.n, 10);
    if (![1, 2, 3].includes(stepNum)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STEP', message: 'Step must be 1, 2, or 3' }
      });
    }

    const pending = req.pendingRegistration;
    const { draft: incomingDraft } = req.body;

    if (!incomingDraft || typeof incomingDraft !== 'object') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_PAYLOAD', message: 'Draft data is required' }
      });
    }

    if (stepNum === 1) {
      if (!incomingDraft.username || incomingDraft.username.length < 3) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Username must be at least 3 characters' }
        });
      }
      if (!incomingDraft.birthYear) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Birth year is required' }
        });
      }

      const usernameLower = String(incomingDraft.username || '').trim().toLowerCase();
      console.log(`[UsernameTrace] Step ${stepNum} Validation: "${incomingDraft.username}" -> "${usernameLower}"`);

      const existingUser = await User.findOne({ username: usernameLower, isDeleted: { $ne: true } });
      
      if (existingUser) {
        console.log(`[UsernameTrace] Step ${stepNum}: Taken by User ${existingUser._id}`);
        return res.status(400).json({
          success: false,
          error: { code: 'USERNAME_TAKEN', message: 'Username is already taken' }
        });
      }
    }

    if (stepNum === 2) {
      const subjects = incomingDraft.subjects || [];
      const customSubjects = incomingDraft.customSubjects || [];
      if (subjects.length === 0 && customSubjects.length === 0) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'At least one subject is required' }
        });
      }
      if (!incomingDraft.learningStyle) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Learning style is required' }
        });
      }
      if (!incomingDraft.studyLevel) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Study level is required' }
        });
      }
    }

    const allowedStep1 = ['username', 'birthYear', 'birthMonth', 'birthDay'];
    const allowedStep2 = ['subjects', 'customSubjects', 'learningStyle', 'studyLevel'];
    const allowedStep3 = [
      'nickname', 'bio', 'avatar', 'avatarPublicId', 'isPrivate',
      'university', 'major', 'department', 'academicYear',
      'expectedGraduation', 'country', 'city', 'interests',
      'experiences', 'availableTimes'
    ];

    let allowedFields;
    if (stepNum === 1) allowedFields = allowedStep1;
    else if (stepNum === 2) allowedFields = allowedStep2;
    else allowedFields = allowedStep3;

    if (!pending.draft) pending.draft = {};

    for (const key of allowedFields) {
      if (incomingDraft[key] !== undefined) {
        pending.draft[key] = incomingDraft[key];
      }
    }

    if (!pending.completedSteps.includes(stepNum)) {
      pending.completedSteps.push(stepNum);
    }

    pending.markModified('draft');
    pending.markModified('completedSteps');
    await pending.save();

    res.json({
      success: true,
      message: `Step ${stepNum} saved`,
      data: {
        completedSteps: pending.completedSteps,
        draft: pending.draft,
      }
    });
  } catch (error) {
    console.error('Onboarding step error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'STEP_ERROR', message: 'Failed to save onboarding step' }
    });
  }
}

/**
 * POST /api/onboarding/complete
 */
async function complete(req, res) {
  try {
    const pending = req.pendingRegistration;
    if (!pending) {
      return res.status(404).json({ success: false, error: { code: 'PENDING_NOT_FOUND', message: 'Registration session not found.' } });
    }

    const { draft } = pending;
    if (!draft) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_DRAFT', message: 'Onboarding data is missing.' } });
    }

    if (!draft.username || !draft.birthYear) {
      return res.status(400).json({
        success: false,
        error: { code: 'INCOMPLETE', message: 'Step 1 is required (username + birth year)' }
      });
    }

    const subjects = [...(draft.subjects || []), ...(draft.customSubjects || [])];
    if (subjects.length === 0 || !draft.learningStyle || !draft.studyLevel) {
      return res.status(400).json({
        success: false,
        error: { code: 'INCOMPLETE', message: 'Step 2 is required (subjects + learning style + study level)' }
      });
    }

    const usernameLower = String(draft.username || '').toLowerCase().trim();
    console.log(`[UsernameTrace] Complete Validation: "${draft.username}" -> "${usernameLower}"`);

    const existingUsername = await User.findOne({ username: usernameLower, isDeleted: { $ne: true } });
    if (existingUsername) {
      console.log(`[UsernameTrace] Complete: Taken by User ${existingUsername._id}`);
      return res.status(400).json({
        success: false,
        error: { code: 'USERNAME_TAKEN', message: 'Username is already taken' }
      });
    }

    const emailSearch = String(pending.email || '').toLowerCase().trim();
    if (!emailSearch) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_EMAIL', message: 'Email address is missing or invalid' } });
    }

    let user = await User.findOne({ email: emailSearch, isDeleted: { $ne: true } });

    if (user && user.isOnboarded) {
      // Idempotency: User is already onboarded, just return the success data
      await PendingRegistration.findByIdAndDelete(pending._id);

      const ip = loginActivityService.getClientIP(req);
      const userAgent = req.headers['user-agent'];
      const deviceId = req.body.deviceId;
      const io = req.app.get('io');
      const { session } = await loginActivityService.recordSession(user._id, ip, userAgent, deviceId, io);

      const accessToken = generateAccessToken(user._id, session ? session._id : null);
      const refreshToken = generateRefreshToken(user._id, session ? session._id : null);

      return res.status(200).json({
        success: true,
        message: 'Registration complete',
        data: {
          token: accessToken,
          refreshToken,
          user: {
            _id: user._id,
            username: user.username,
            email: user.email,
            nickname: user.nickname,
            profileImage: user.profileImage,
            isEmailVerified: user.isEmailVerified,
            isOnboarded: user.isOnboarded,
            subjects: user.subjects,
            level: user.level,
            learningStyle: user.learningStyle,
          }
        }
      });
    }

    const birthDateISO = (draft.birthYear && draft.birthMonth && draft.birthDay)
      ? new Date(parseInt(draft.birthYear), parseInt(draft.birthMonth) - 1, parseInt(draft.birthDay))
      : undefined;

    // Safety check: if date is invalid, don't pass it to Mongoose
    if (birthDateISO && isNaN(birthDateISO.getTime())) {
      console.warn('[ONBOARDING_COMPLETE] Invalid birth date generated:', draft.birthYear, draft.birthMonth, draft.birthDay);
    }

    const userData = {
      username: usernameLower,
      nickname: draft.nickname || usernameLower,
      isOnboarded: true,
      isEmailVerified: !!pending.emailVerified,
      subjects,
      level: draft.studyLevel,
      learningStyle: draft.learningStyle,
      studyStyle: draft.learningStyle,
      isPrivate: !!draft.isPrivate,
      dateOfBirth: (birthDateISO && !isNaN(birthDateISO.getTime())) ? birthDateISO : undefined,
    };

    if (pending.provider === 'google') {
      userData.googleId = pending.googleSub;
      userData.authProvider = 'google';
      if (pending.googleProfile?.picture) {
        userData.profileImage = pending.googleProfile.picture;
      }
    }

    if (draft.bio) userData.bio = draft.bio;
    if (draft.avatar) userData.profileImage = draft.avatar;
    if (draft.avatarPublicId) userData.profileImagePublicId = draft.avatarPublicId;
    if (draft.university) { userData.university = draft.university; userData.institution = draft.university; }
    if (draft.department) userData.department = draft.department;
    if (draft.major) userData.major = draft.major;
    if (draft.academicYear) userData.academicYear = draft.academicYear;
    if (draft.expectedGraduation) {
      const graduationYear = parseInt(draft.expectedGraduation, 10);
      if (!isNaN(graduationYear)) {
        userData.expectedGraduation = new Date(graduationYear, 5, 1);
      }
    }
    if (draft.country || draft.city) {
      userData.location = { country: draft.country, city: draft.city };
      userData.country = draft.country;
    }
    if (draft.interests?.length > 0) userData.interests = draft.interests;
    if (draft.experiences) userData.experiences = draft.experiences;
    if (draft.availableTimes?.length > 0) userData.availableTimes = draft.availableTimes;

    if (pending.provider === 'password' && pending.passwordHash) {
      userData.password = pending.passwordHash;
      userData.authProvider = 'local';
    }

    if (user) {
      // Update existing record if not onboarded — Atomic check using findOneAndUpdate to prevent race conditions
      user = await User.findOneAndUpdate(
        { _id: user._id, isOnboarded: false },
        { $set: userData },
        { new: true, runValidators: true }
      );

      if (!user) {
        // Race fallback: Another request finished onboarding this user record.
        user = await User.findOne({ email: emailSearch, isDeleted: { $ne: true } });
        if (!user || !user.isOnboarded) {
          throw new Error('User record conflict during update');
        }
        // Redirect to success flow
      }
    } else {
      // Create new record
      userData.email = emailSearch;
      user = new User(userData);
      await user.save();
    }

    if (user) {
      await PendingRegistration.findByIdAndDelete(pending._id);

      const ip = loginActivityService.getClientIP(req);
      const userAgent = req.headers['user-agent'];
      const deviceId = req.body.deviceId;
      const io = req.app.get('io');
      const { session } = await loginActivityService.recordSession(user._id, ip, userAgent, deviceId, io);

      const accessToken = generateAccessToken(user._id, session ? session._id : null);
      const refreshToken = generateRefreshToken(user._id, session ? session._id : null);

      return res.status(200).json({
        success: true,
        message: 'Registration complete',
        data: {
          token: accessToken,
          refreshToken,
          user: {
            _id: user._id,
            username: user.username,
            email: user.email,
            nickname: user.nickname,
            profileImage: user.profileImage,
            isEmailVerified: user.isEmailVerified,
            isOnboarded: user.isOnboarded,
            subjects: user.subjects,
            level: user.level,
            learningStyle: user.learningStyle,
          }
        }
      });
    }

    throw new Error('User processing failed');

  } catch (error) {
    console.error('[ONBOARDING_COMPLETE_ERROR]', {
      message: error.message,
      code: error.code,
      name: error.name,
      email: req.pendingRegistration?.email,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });

    // Handle duplicate key errors (E11000) for edge case race conditions on creation
    if (error.code === 11000) {
      const emailSearch = String(req.pendingRegistration?.email || '').toLowerCase().trim();
      const user = await User.findOne({ email: emailSearch, isDeleted: { $ne: true } });

      if (user && user.isOnboarded) {
        // Idempotent recovery: The user actually exists and is onboarded now.
        return res.status(200).json({
          success: true,
          message: 'Registration complete',
          data: {
            token: generateAccessToken(user._id, null),
            refreshToken: generateRefreshToken(user._id, null),
            user: { _id: user._id, username: user.username, email: user.email, isOnboarded: true }
          }
        });
      }

      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE', message: `${field || 'Value'} already exists.` }
      });
    }

    if (error.name === 'ValidationError') {
      const firstError = Object.values(error.errors)[0];
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          field: firstError ? firstError.path : undefined,
          message: Object.values(error.errors).map(e => e.message).join(', ')
        }
      });
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'COMPLETE_ERROR',
        message: 'Failed to complete registration',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      }
    });
  }
}

/**
 * GET /api/onboarding/status
 */
async function status(req, res) {
  try {
    const pending = req.pendingRegistration;
    if (!pending) {
      return res.status(404).json({
        success: false,
        error: { code: 'PENDING_NOT_FOUND', message: 'Registration session not found.' }
      });
    }
    res.json({
      success: true,
      data: {
        email: pending.email,
        provider: pending.provider,
        emailVerified: pending.emailVerified,
        completedSteps: pending.completedSteps,
        draft: pending.draft,
        googleProfile: pending.googleProfile,
        expiresAt: pending.expiresAt,
      }
    });
  } catch (error) {
    console.error('Onboarding status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'STATUS_ERROR', message: 'Failed to get onboarding status' }
    });
  }
}

/**
 * POST /api/onboarding/check-username
 */
async function checkUsername(req, res) {
  try {
    const rawUsername = req.body?.username;
    const lower = String(rawUsername || '').trim().toLowerCase();
    console.log(`[UsernameTrace] checkUsername: "${rawUsername}" -> "${lower}"`);

    if (!lower || lower.length < 3) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_USERNAME', message: 'Username must be at least 3 characters' }
      });
    }

    const existingUser = await User.findOne({
      username: lower,
      isDeleted: { $ne: true }
    }).lean();

    const taken = !!existingUser;
    if (taken) console.log(`[UsernameTrace] checkUsername: Taken by User ${existingUser._id}`);

    res.json({
      success: true,
      available: !taken,
      message: taken ? 'Username is already taken' : 'Username is available'
    });
  } catch (error) {
    console.error('Check username error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to check username' }
    });
  }
}

module.exports = { initiate, googleInitiate, step, complete, status, checkUsername };
