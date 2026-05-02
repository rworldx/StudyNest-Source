const cloudinary = require('cloudinary').v2;
const User = require('../models/User');
const { cacheManager } = require('../middleware/cache');
const { logger } = require('../config/logger');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

// ── Profile ─────────────────────────────────────

const getProfile = async (req, res) => {
  const { id } = req.params;

  const user = await User.findById(id).select('-password -refreshTokens');

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found' }
    });
  }

  const PartnerRequest = require('../models/PartnerRequest');
  const rel = await PartnerRequest.findOne({
    $or: [
      { sender: req.user._id, receiver: user._id },
      { sender: user._id, receiver: req.user._id }
    ]
  }).select('sender receiver status');

  let relationshipStatus = 'none';
  let partnerRequestId = null;
  if (rel) {
    partnerRequestId = rel._id;
    if (rel.status === 'accepted') relationshipStatus = 'accepted';
    else if (rel.status === 'pending') relationshipStatus = rel.sender.toString() === req.user._id.toString() ? 'pending_sent' : 'pending_received';
  }

  const visibility = user.preferences?.privacy?.profileVisibility || 'public';
  const accountType = visibility === 'public' ? 'public' : 'private';

  const isSelf = user._id.toString() === req.user._id.toString();
  let payload = user.toObject();

  payload.relationshipStatus = relationshipStatus;
  payload.partnerRequestId = partnerRequestId;
  payload.accountType = accountType;

  const partnersCount = await PartnerRequest.countDocuments({
    $or: [
      { sender: user._id, status: 'accepted' },
      { receiver: user._id, status: 'accepted' }
    ]
  });
  payload.partnersCount = partnersCount;

  if (user.preferences?.privacy?.showOnlineStatus === false) {
    delete payload.lastSeen;
    payload.isOnline = false;
  }

  if (!(visibility === 'public' || relationshipStatus === 'accepted' || isSelf)) {
    payload = {
      _id: user._id,
      nickname: user.nickname,
      username: user.username,
      profileImage: user.profileImage,
      bio: user.bio,
      lastSeen: payload.lastSeen,
      relationshipStatus,
      partnerRequestId,
      accountType,
    };
  }

  res.status(200).json({ success: true, user: payload });
};

const updateProfile = async (req, res) => {
  const {
    nickname, bio, institution, university, major, phoneNumber, country,
    department, academicYear, expectedGraduation, experiences, subjects,
    interests, level, learningStyle, studyStyle, availableTimes, location,
    avatar, preferences, dateOfBirth, isPrivate, isOnboarded,
  } = req.body || {};

  const updates = {};
  if (nickname !== undefined) updates.nickname = nickname;
  if (bio !== undefined) updates.bio = bio;
  if (institution !== undefined) updates.institution = institution;
  if (university !== undefined) updates.university = university;
  if (major !== undefined) updates.major = major;
  if (phoneNumber !== undefined) {
    const raw = String(phoneNumber).trim();
    const match = /^\+(\d{1,4})\s+(\d{0,15})$/.exec(raw);
    if (match) {
      const cc = match[1];
      const subscriber = (match[2] || '').replace(/\D/g, '');
      updates.phoneNumber = subscriber ? `+${cc} ${subscriber}` : `+${cc} `;
    } else {
      updates.phoneNumber = raw;
    }
  }
  if (country !== undefined) updates.country = country;
  if (department !== undefined) updates.department = department;
  if (academicYear !== undefined) updates.academicYear = academicYear;
  if (expectedGraduation !== undefined) {
    try {
      if (typeof expectedGraduation === 'string' && /^\d{4}$/.test(expectedGraduation)) {
        updates.expectedGraduation = new Date(Number(expectedGraduation), 0, 1);
      } else if (typeof expectedGraduation === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(expectedGraduation)) {
        const [y, m, d] = expectedGraduation.split('-').map((x) => parseInt(x, 10));
        updates.expectedGraduation = new Date(y, (m - 1), d);
      } else {
        updates.expectedGraduation = expectedGraduation;
      }
    } catch {
      updates.expectedGraduation = expectedGraduation;
    }
  }
  if (experiences !== undefined) updates.experiences = experiences;
  if (Array.isArray(subjects)) updates.subjects = subjects;
  if (Array.isArray(interests)) updates.interests = interests;
  if (level !== undefined) updates.level = level;
  if (learningStyle !== undefined) updates.learningStyle = learningStyle;
  if (studyStyle !== undefined) {
    updates.learningStyle = studyStyle;
    updates.studyStyle = studyStyle;
  }
  if (Array.isArray(availableTimes)) updates.availableTimes = availableTimes;
  if (location !== undefined) {
    updates.location = { country: location?.country || '', city: location?.city || '' };
  }
  if (avatar !== undefined) {
    if (typeof avatar === 'string' && (avatar.startsWith('data:') || avatar.length > 10000)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'BASE64_IMAGE_NOT_ALLOWED',
          message: 'Base64 image strings and excessively long URLs are not allowed. Please upload the image to Cloudinary first and send the URL.'
        }
      });
    }
    updates.profileImage = avatar;
  }
  if (preferences !== undefined) updates.preferences = preferences;
  if (isPrivate !== undefined) {
    updates.isPrivate = isPrivate;
    console.log('🔐 Setting isPrivate in updates:', isPrivate);
  }
  if (isOnboarded !== undefined) updates.isOnboarded = isOnboarded;

  if (dateOfBirth !== undefined) {
    try {
      const dobDate = new Date(dateOfBirth);
      if (!isNaN(dobDate.getTime())) updates.dateOfBirth = dobDate;
    } catch (_error) {
      console.error('Date of birth conversion failed:', _error.message);
    }
  } else if (req.body && typeof req.body.age === 'number' && Number.isFinite(req.body.age)) {
    const numericAge = Math.floor(req.body.age);
    if (numericAge >= 13) {
      const today = new Date();
      updates.dateOfBirth = new Date(today.getFullYear() - numericAge, today.getMonth(), today.getDate());
    }
  }

  console.log('📦 Updates to be saved:', { isPrivate: updates.isPrivate, keys: Object.keys(updates) });

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('-password -refreshTokens');

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found' }
    });
  }

  console.log('✅ User updated in MongoDB:', {
    isPrivate: user.isPrivate,
    hasIsPrivate: 'isPrivate' in user,
    userDoc: user.toObject(),
    id: user._id
  });

  await cacheManager.invalidateUser(req.user._id);

  logger.businessEvent('profile_updated', req.user._id, { updatedFields: Object.keys(updates) });

  try {
    const io = req.app.get('io');
    if (io) {
      io.emit(SOCKET_EVENTS.PROFILE_UPDATED, {
        user: user.toObject(),
        updatedFields: Object.keys(updates),
        timestamp: new Date().toISOString()
      });
    }
  } catch (e) {
    console.error('Failed to emit profile_updated:', e?.message || e);
  }

  console.log('📤 Sending response to client:', { isPrivate: user.isPrivate, id: user._id });

  res.status(200).json({ success: true, message: 'Profile updated successfully', user });
};

// ── AI helpers ──────────────────────────────────

const getProfileSummary = async (req, res) => {
  const user = await User.findById(req.user._id).select('nickname username bio interests experiences major department academicYear university subjects learningStyle status stats preferences').lean();
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.json({ success: true, data: user });
};

const getAiDetails = async (req, res) => {
  const { type, limit = 5 } = req.query;
  const userId = req.user._id;

  if (type === 'sessions') {
    const Session = require('../models/Session');
    const sessions = await Session.find({ 'participants.user': userId })
      .select('title subject scheduledFor durationMinutes type roomId')
      .sort({ scheduledFor: -1 })
      .limit(Number(limit))
      .lean();
    return res.json({ success: true, data: sessions });
  }

  if (type === 'notes') {
    const Note = require('../models/Note');
    const notes = await Note.find({ author: userId })
      .select('title subject createdAt visibility summary')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();
    return res.json({ success: true, data: notes });
  }

  if (type === 'partners') {
    const PartnerRequest = require('../models/PartnerRequest');
    const rawRows = await PartnerRequest.find({
      $or: [{ sender: userId }, { receiver: userId }],
      status: 'accepted'
    })
      .populate('sender receiver', 'username nickname subjects level isOnline profileImage')
      .lean();

    const partnerMap = new Map();
    rawRows.forEach(p => {
      const partner = String(p.sender._id) === String(userId) ? p.receiver : p.sender;
      if (partner && partner._id) partnerMap.set(String(partner._id), partner);
    });

    const formattedPartners = Array.from(partnerMap.values())
      .slice(0, Number(limit))
      .map(partner => ({
        id: partner._id,
        username: partner.username,
        nickname: partner.nickname,
        subjects: partner.subjects,
        isOnline: partner.isOnline,
        profileImage: partner.profileImage
      }));

    return res.json({ success: true, data: formattedPartners });
  }

  res.status(400).json({ success: false, message: 'Invalid detail type requested' });
};

// ── Avatar upload ───────────────────────────────

const uploadAvatar = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: { code: 'NO_FILE', message: 'No file uploaded' }
    });
  }

  try {
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder: 'studynest/avatars',
          public_id: `avatar_${req.user._id}_${Date.now()}`,
          transformation: [
            { width: 300, height: 300, crop: 'fill', gravity: 'face' },
            { quality: 'auto:good' },
            { format: 'auto' }
          ]
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      ).end(req.file.buffer);
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profileImage: result.secure_url, profileImagePublicId: result.public_id },
      { new: true }
    ).select('-password -refreshTokens');

    await cacheManager.invalidateUser(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Profile image uploaded successfully',
      imageUrl: result.secure_url,
      publicId: result.public_id,
      user
    });
  } catch (_error) {
    console.error('Cloudinary upload error:', _error);
    res.status(500).json({
      success: false,
      error: { code: 'UPLOAD_ERROR', message: 'Failed to upload image' }
    });
  }
};

// ── Search ──────────────────────────────────────

const searchUsers = async (req, res) => {
  const {
    subjects, institution, country, city, learningStyle,
    minAge, maxAge, search, page = 1, limit = 20
  } = req.query;

  const filters = {};
  if (subjects) filters.subjects = Array.isArray(subjects) ? subjects : [subjects];
  if (institution) filters.institution = institution;
  if (country) filters.country = country;
  if (city) filters.city = city;
  if (learningStyle) filters.learningStyle = learningStyle;
  if (minAge || maxAge) {
    filters.ageRange = {};
    if (minAge) filters.ageRange.min = parseInt(minAge);
    if (maxAge) filters.ageRange.max = parseInt(maxAge);
  }
  if (search) filters.search = search;

  const users = await User.searchUsers(filters, req.user._id)
    .limit(limit * 1)
    .skip((page - 1) * limit);

  const totalUsers = await User.searchUsers(filters, req.user._id).countDocuments();

  const totalPages = Math.ceil(totalUsers / limit);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  res.status(200).json({
    success: true,
    users: users.map(user => ({
      _id: user._id,
      username: user.username,
      nickname: user.nickname,
      profileImage: user.profileImage,
      institution: user.institution,
      subjects: user.subjects,
      learningStyle: user.learningStyle,
      location: user.location,
      stats: user.stats,
      lastSeen: user.preferences?.privacy?.showOnlineStatus !== false ? user.lastSeen : null,
      age: user.age
    })),
    pagination: {
      currentPage: parseInt(page),
      totalPages,
      totalUsers,
      hasNextPage,
      hasPrevPage,
      limit: parseInt(limit)
    }
  });
};

// ── Stats ───────────────────────────────────────

const getStats = async (req, res) => {
  const user = await User.findById(req.user._id).select('stats');

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found' }
    });
  }

  const Session = require('../models/Session');
  const Note = require('../models/Note');
  const PartnerRequest = require('../models/PartnerRequest');

  const [upcomingSessions, partnersCount, publishedNotes] = await Promise.all([
    Session.countDocuments({
      $or: [
        { creator: req.user._id },
        { 'participants.user': req.user._id }
      ],
      startTime: { $gt: new Date() },
      isCompleted: false
    }),
    PartnerRequest.countDocuments({
      $or: [
        { sender: req.user._id, status: 'accepted' },
        { receiver: req.user._id, status: 'accepted' }
      ]
    }),
    Note.countDocuments({ author: req.user._id, isPublished: true })
  ]);

  res.status(200).json({
    success: true,
    stats: { ...user.stats.toObject(), upcomingSessions, partnersCount, publishedNotes }
  });
};

// ── Study hours / streak ────────────────────────

const resetStudyHours = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
  }
  user.stats.totalStudyHours = 0;
  if (typeof user.stats.totalStudyMinutes === 'number') user.stats.totalStudyMinutes = 0;
  await user.save();
  res.status(200).json({ success: true, data: { totalHours: user.stats.totalStudyHours } });
};

const streakTick = async (req, res) => {
  const { minutes = 0, timezone, source = 'app' } = req.body || {};
  const { addStudyMinutes } = require('../services/streakService');
  const tz = String(timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const data = await addStudyMinutes(req.user._id, minutes, tz, source);

  if (data.updatedToday && data.currentStreak >= 1) {
    try {
      const { notifyActivityStreak, notifyStreakMilestone } = require('../services/notificationService');
      const io = req.app.get('io');

      notifyActivityStreak(io, req.user._id, {
        streakDays: data.currentStreak,
        qualifiedMinutes: data.todayMinutes,
        date: new Date().toISOString(),
        timezone: tz,
      }).catch(() => { });

      const milestones = [3, 7, 14, 30, 60, 100, 365];
      if (milestones.includes(data.currentStreak)) {
        notifyStreakMilestone(io, req.user._id, data.currentStreak).catch(() => { });
      }
    } catch (_error) {
      console.error('Failed to notify streak:', _error);
    }
  }

  res.status(200).json({ success: true, data });
};

const streakCheck = async (req, res) => {
  const { timezone } = req.query;
  const { checkMissedDay } = require('../services/streakService');
  const tz = String(timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  await checkMissedDay(req.user._id, tz);
  const user = await User.findById(req.user._id).select('stats lastStreakUpdate');
  if (!user) return res.status(404).json({ success: false });
  res.status(200).json({
    success: true,
    data: {
      currentStreak: user.stats.currentStreak,
      longestStreak: user.stats.longestStreak,
      lastStreakUpdate: user.lastStreakUpdate
    }
  });
};

// ── Weekly activity ─────────────────────────────

const getWeeklyActivity = async (req, res) => {
  const WeeklyActivity = require('../models/WeeklyActivity');

  const getLastSaturday = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const jsDay = d.getDay();
    const daysSinceSaturday = (jsDay + 1) % 7;
    d.setDate(d.getDate() - daysSinceSaturday);
    return d;
  };

  const addDays = (date, days) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  };

  const resolveDocAndIndex = async (userId, date) => {
    const { year, weekNumber } = WeeklyActivity.getYearAndWeek(date);
    const activity = await WeeklyActivity.findOne({ user: userId, year, weekNumber });
    const idx = (date.getDay() + 6) % 7;
    return { activity, idx };
  };

  const now = new Date();
  const weekStart = getLastSaturday(now);
  const weekEnd = addDays(weekStart, 6);

  const dayLabels = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

  const dailyStudyMinutes = {
    saturday: 0, sunday: 0, monday: 0, tuesday: 0, wednesday: 0, thursday: 0, friday: 0
  };

  const promises = [];
  for (let i = 0; i < 7; i++) {
    promises.push(resolveDocAndIndex(req.user._id, addDays(weekStart, i)));
  }

  const results = await Promise.all(promises);
  results.forEach((result, i) => {
    const { activity, idx } = result;
    dailyStudyMinutes[dayLabels[i]] = activity ? Number(activity.dailyStudyMinutes[idx] || 0) : 0;
  });

  const totalWeekMinutes = Object.values(dailyStudyMinutes).reduce((a, b) => a + b, 0);

  return res.status(200).json({
    success: true,
    data: { weekStart, weekEnd, dailyStudyMinutes, totalWeekMinutes }
  });
};

const resetWeeklyActivity = async (req, res) => {
  const WeeklyActivity = require('../models/WeeklyActivity');
  const userId = req.user._id;
  await WeeklyActivity.deleteMany({ user: userId });

  const activity = await WeeklyActivity.getCurrentWeekActivity(userId);
  activity.dailyStudyMinutes = [0, 0, 0, 0, 0, 0, 0];
  await activity.save();

  const dayMap = {
    saturday: activity.dailyStudyMinutes[5] || 0,
    sunday: activity.dailyStudyMinutes[6] || 0,
    monday: activity.dailyStudyMinutes[0] || 0,
    tuesday: activity.dailyStudyMinutes[1] || 0,
    wednesday: activity.dailyStudyMinutes[2] || 0,
    thursday: activity.dailyStudyMinutes[3] || 0,
    friday: activity.dailyStudyMinutes[4] || 0,
  };

  return res.status(200).json({
    success: true,
    message: 'Weekly data reset to zero',
    data: { weekStart: activity.weekStartDate, weekEnd: activity.weekEndDate, dailyStudyMinutes: dayMap, totalWeekMinutes: 0 }
  });
};

// ── Preferences ─────────────────────────────────

const updatePreferences = async (req, res) => {
  const { preferences } = req.body;

  if (!preferences) {
    return res.status(400).json({
      success: false,
      error: { code: 'MISSING_PREFERENCES', message: 'Preferences object is required' }
    });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { preferences } },
    { new: true, runValidators: true }
  ).select('-password -refreshTokens');

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found' }
    });
  }

  await cacheManager.invalidateUser(req.user._id);

  res.status(200).json({ success: true, message: 'Preferences updated successfully', preferences: user.preferences });
};

const toggleFocusMode = async (req, res) => {
  const { enabled } = req.body;

  if (typeof enabled !== 'boolean') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_INPUT', message: 'enabled must be a boolean' }
    });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { 'preferences.focusMode': enabled } },
    { new: true, runValidators: true }
  ).select('preferences.focusMode');

  await cacheManager.invalidateUser(req.user._id);

  res.status(200).json({
    success: true,
    message: enabled ? 'Focus mode enabled' : 'Focus mode disabled',
    focusMode: user.preferences.focusMode
  });
};

const updateOnlineStatus = async (req, res) => {
  const { isOnline } = req.body;

  if (typeof isOnline !== 'boolean') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_INPUT', message: 'isOnline must be a boolean' }
    });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { 'preferences.privacy.showOnlineStatus': isOnline } },
    { new: true }
  ).select('isOnline lastSeen preferences.privacy.showOnlineStatus');

  await cacheManager.invalidateUser(req.user._id);

  res.status(200).json({
    success: true,
    message: isOnline ? 'You are now online' : 'You are now offline',
    isOnline: user.isOnline
  });
};

const updateMessagingPreferences = async (req, res) => {
  const { sortBy, filterCategory, compactSidebar, enterToSend } = req.body;

  const updates = {};
  if (sortBy && ['recent', 'unread', 'pinned'].includes(sortBy)) {
    updates['preferences.messaging.sortBy'] = sortBy;
  }
  if (filterCategory && ['all', 'general', 'study', 'personal', 'work'].includes(filterCategory)) {
    updates['preferences.messaging.filterCategory'] = filterCategory;
  }
  if (typeof compactSidebar === 'boolean') {
    updates['preferences.messaging.compactSidebar'] = compactSidebar;
  }
  if (typeof enterToSend === 'boolean') {
    updates['preferences.messaging.enterToSend'] = enterToSend;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'NO_UPDATES', message: 'No valid messaging preferences provided' }
    });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('preferences.messaging preferences.focusMode');

  await cacheManager.invalidateUser(req.user._id);

  res.status(200).json({
    success: true,
    message: 'Messaging preferences updated',
    messaging: user.preferences.messaging,
    focusMode: user.preferences.focusMode
  });
};

// ── Blocked users ───────────────────────────────

const getBlockedUsers = async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate('blockedUsers', 'username nickname profileImage')
    .select('blockedUsers');

  res.status(200).json({ success: true, blockedUsers: user.blockedUsers || [] });
};

// ── Account ─────────────────────────────────────

const deactivateAccount = async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { isActive: false, deactivatedAt: new Date() },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User not found' }
    });
  }

  await user.clearRefreshTokens();

  res.status(200).json({ success: true, message: 'Account deactivated successfully' });
};

// ── Activity history ────────────────────────────

const getActivityLikes = async (req, res) => {
  const NoteLike = require('../models/NoteLike');
  const likes = await NoteLike.find({ user: req.user._id })
    .populate({
      path: 'note',
      select: 'title content author publishedAt',
      populate: { path: 'author', select: 'username nickname profileImage' }
    })
    .sort({ createdAt: -1 })
    .lean();

  const items = likes
    .filter(l => l.note)
    .map(l => {
      const n = l.note;
      return {
        noteId: n._id,
        title: n.title,
        preview: (n.content || '').slice(0, 140),
        likedAt: l.createdAt,
        author: {
          id: n.author?._id,
          username: n.author?.username,
          nickname: n.author?.nickname,
          profileImage: n.author?.profileImage,
        }
      };
    });

  res.status(200).json({ success: true, items });
};

const getActivityComments = async (req, res) => {
  const Comment = require('../models/Comment');
  const comments = await Comment.find({ author: req.user._id })
    .populate('note', 'title content author publishedAt')
    .populate('author', 'username nickname profileImage')
    .sort({ createdAt: -1 })
    .lean();

  const items = comments.map(c => ({
    commentId: c._id,
    noteId: c.note?._id,
    title: c.note?.title,
    preview: (c.content || '').slice(0, 140),
    commentDate: c.createdAt,
    author: c.note?.author,
  }));

  res.status(200).json({ success: true, items });
};

module.exports = {
  getProfile,
  updateProfile,
  getProfileSummary,
  getAiDetails,
  uploadAvatar,
  searchUsers,
  getStats,
  resetStudyHours,
  streakTick,
  streakCheck,
  getWeeklyActivity,
  resetWeeklyActivity,
  updatePreferences,
  toggleFocusMode,
  updateOnlineStatus,
  updateMessagingPreferences,
  getBlockedUsers,
  deactivateAccount,
  getActivityLikes,
  getActivityComments,
};
