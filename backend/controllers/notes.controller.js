const mongoose = require('mongoose');
const Note = require('../models/Note');
const Comment = require('../models/Comment');
const User = require('../models/User');
const Bookmark = require('../models/Bookmark');
const NoteLike = require('../models/NoteLike');
const NoteView = require('../models/NoteView');
const PartnerRequest = require('../models/PartnerRequest');
const { cloudinary } = require('../config/cloudinary');
const { cacheManager } = require('../middleware/cache');
const { canAccessNote } = require('../helpers/accessControl');
const { notifyNoteLiked, notifyNoteCommented } = require('../services/notificationService');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

// ── Feed ────────────────────────────────────────

const getFeed = async (req, res) => {
  const { cursor, limit = 20 } = req.query;
  const parsedLimit = Math.min(Math.max(parseInt(limit), 1), 50);

  // Fetch explicitly blocked users and users who blocked me
  const user = await User.findById(req.user._id).select('+blockedUsers').lean();
  const blockedByUser = (user.blockedUsers || []).map(b => b.user.toString());
  const usersWhoBlockedMe = await User.find({ 'blockedUsers.user': req.user._id }).distinct('_id');
  const excludedUserIds = [...new Set([...blockedByUser, ...usersWhoBlockedMe.map(id => id.toString())])];
  const validExcludedIds = excludedUserIds.filter(id => id && /^[0-9a-fA-F]{24}$/.test(String(id)));

  const query = {
    isDeleted: { $ne: true },
    isPublished: true,
    visibility: 'public',
    author: { $nin: validExcludedIds }
  };

  if (cursor && /^[0-9a-fA-F]{24}$/.test(String(cursor))) {
    query._id = { $lt: cursor };
  }

  const results = await Note.find(query)
    .populate('author', 'username nickname profileImage profileImagePublicId isOnline')
    .sort({ createdAt: -1 })
    .limit(parsedLimit + 1)
    .lean();

  const hasMore = results.length > parsedLimit;
  const slice = hasMore ? results.slice(0, parsedLimit) : results;

  const noteIds = slice.map(n => n._id);
  const [likedNoteIds, bookmarkedNoteIds, commentCountResults] = await Promise.all([
    NoteLike.find({ note: { $in: noteIds }, user: req.user._id }).distinct('note'),
    Bookmark.find({ note: { $in: noteIds }, user: req.user._id }).distinct('note'),
    Comment.aggregate([
      { $match: { note: { $in: noteIds } } },
      { $group: { _id: '$note', count: { $sum: 1 } } }
    ])
  ]);

  const likedSet = new Set(likedNoteIds.map(id => id.toString()));
  const bookmarkedSet = new Set(bookmarkedNoteIds.map(id => id.toString()));
  const commentCountMap = new Map(commentCountResults.map(r => [r._id.toString(), r.count]));

  const finalNotes = slice.map(note => ({
    ...note,
    id: note._id, // Essential for frontend UnifiedNote type
    likedByMe: likedSet.has(note._id.toString()),
    isBookmarked: bookmarkedSet.has(note._id.toString()),
    commentCount: commentCountMap.get(note._id.toString()) || 0,
    author: note.author || { username: 'Unknown', nickname: 'Unknown User' }
  }));

  res.status(200).json({
    success: true,
    data: {
      notes: finalNotes,
      nextCursor: hasMore ? slice[slice.length - 1]._id : null
    }
  });
};

// ── List / Query ────────────────────────────────

const listNotes = async (req, res) => {
  try {
    const { type = 'accessible', subject, search, tags, page: _page = 1, limit = 20, cursor, sortBy = 'publishedAt', sortOrder = 'desc' } = req.query;

    const parsedLimit = Math.min(Math.max(parseInt(limit), 1), 100);
    const filters = {
      subject,
      search,
      tags: tags ? String(tags).split(',') : undefined,
      sortBy,
      sortOrder
    };

    // --- Trending Logic ---
    if (type === 'trending' && !cursor) {
      const notes = await Note.getTrendingNotes(7, parseInt(limit));
      const shapedBase = notes.map((n) => {
        const obj = n.toObject ? n.toObject() : n;
        obj.likeCount = typeof n.likeCount === 'number' ? n.likeCount : (Array.isArray(n.likes) ? n.likes.length : 0);
        obj.viewCount = typeof n.viewCount === 'number' ? n.viewCount : (Array.isArray(n.views) ? n.views.length : 0);
        try {
          obj.likedByMe = Array.isArray(n.likes) && n.likes.some((l) => String(l.user) === String(req.user._id));
        } catch { obj.likedByMe = false; }
        return obj;
      });

      const noteIds = shapedBase.map(n => n._id);
      const [likedNoteIds, bookmarkedNoteIds] = await Promise.all([
        NoteLike.find({ note: { $in: noteIds }, user: req.user._id }).distinct('note'),
        Bookmark.find({ note: { $in: noteIds }, user: req.user._id }).distinct('note')
      ]);
      const likedSet = new Set(likedNoteIds.map(id => id.toString()));
      const bookmarkedSet = new Set(bookmarkedNoteIds.map(id => id.toString()));

      const shaped = await Promise.all(shapedBase.map(async (obj) => {
        try {
          const count = await Comment.countDocuments({ note: obj._id || obj.id });
          return {
            ...obj,
            id: obj._id || obj.id, // Essential for frontend UnifiedNote type
            commentCount: count,
            likedByMe: likedSet.has(String(obj._id || obj.id)) || obj.likedByMe,
            isBookmarked: bookmarkedSet.has(String(obj._id || obj.id))
          };
        } catch { return { ...obj, id: obj._id || obj.id, commentCount: 0 }; }
      }));
      return res.status(200).json({
        success: true,
        data: shaped,
        notes: shaped,
        pagination: { hasMore: false, nextCursor: null, totalCount: shaped.length }
      });
    }

    // --- Standard Query Building ---
    let query = { isDeleted: { $ne: true } };

    if (type === 'my') {
      query.author = req.user._id;
    } else if (type === 'public') {
      const partnerDocs = await PartnerRequest.findPartners(req.user._id);
      const pids = partnerDocs.map(r =>
        String(r.sender?._id || r.sender) === String(req.user._id) ? (r.receiver?._id || r.receiver) : (r.sender?._id || r.sender)
      );
      query.author = { $in: pids };
      query.visibility = 'public';
      query.isPublished = { $ne: false };
    } else if (type === 'accessible') {
      const partnerDocs = await PartnerRequest.findPartners(req.user._id);
      const pids = partnerDocs.map(r =>
        String(r.sender?._id || r.sender) === String(req.user._id) ? (r.receiver?._id || r.receiver) : (r.sender?._id || r.sender)
      );
      query.$or = [
        { author: req.user._id },
        { author: { $in: pids }, visibility: 'public', isPublished: { $ne: false } },
        { author: { $in: pids }, visibility: 'partners', isPublished: { $ne: false } },
        { visibility: 'specific', allowedUserIds: req.user._id },
      ];
    } else if (type === 'partner-notes') {
      const partnerDocs = await PartnerRequest.findPartners(req.user._id);
      const pids = partnerDocs.map(r =>
        String(r.sender?._id || r.sender) === String(req.user._id) ? (r.receiver?._id || r.receiver) : (r.sender?._id || r.sender)
      );
      query.$or = [
        { visibility: 'public', isPublished: { $ne: false }, author: { $in: pids } },
        { visibility: 'partners', isPublished: { $ne: false }, author: { $in: pids } },
        { visibility: 'specific', allowedUserIds: req.user._id, author: { $in: pids } },
      ];
    }

    // Filters
    if (filters.subject) query.subject = filters.subject;
    if (filters.tags && filters.tags.length > 0) query.tags = { $in: filters.tags };
    if (filters.search) query.$text = { $search: filters.search };

    // Cursor Pagination
    if (cursor) {
      query._id = { $lt: cursor };
    }

    const sort = { createdAt: -1, _id: -1 };

    const results = await Note.find(query)
      .select('title content subject visibility tags attachments author publishedAt createdAt updatedAt isPublished likeCount viewCount likes views')
      .populate('author', 'username nickname profileImage institution')
      .sort(sort)
      .limit(parsedLimit + 1)
      .lean();

    const hasMore = results.length > parsedLimit;
    const slice = hasMore ? results.slice(0, parsedLimit) : results;

    const noteIds = slice.map(n => n._id);
    const [likedNoteIds, bookmarkedNoteIds, commentCounts] = await Promise.all([
      NoteLike.find({ note: { $in: noteIds }, user: req.user._id }).distinct('note'),
      Bookmark.find({ note: { $in: noteIds }, user: req.user._id }).distinct('note'),
      Comment.aggregate([
        { $match: { note: { $in: noteIds } } },
        { $group: { _id: '$note', count: { $sum: 1 } } }
      ])
    ]);

    const likedSet = new Set(likedNoteIds.map(id => id.toString()));
    const bookmarkedSet = new Set(bookmarkedNoteIds.map(id => id.toString()));
    const commentCountMap = new Map(commentCounts.map(c => [c._id.toString(), c.count]));

    const finalNotes = slice.map(note => ({
      ...note,
      id: note._id,
      likedByMe: likedSet.has(note._id.toString()),
      isBookmarked: bookmarkedSet.has(note._id.toString()),
      commentCount: commentCountMap.get(note._id.toString()) || 0,
      author: note.author || { username: 'Unknown', nickname: 'Unknown User' }
    }));

    res.status(200).json({
      success: true,
      data: finalNotes,
      notes: finalNotes,
      pagination: {
        hasMore,
        nextCursor: hasMore ? slice[slice.length - 1]._id : null,
        totalCount: slice.length
      }
    });

  } catch (err) {
    console.error('Notes fetch error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notes',
      data: [],
      notes: []
    });
  }
};

// ── Create ──────────────────────────────────────

const createNote = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() }
    });
  }

  let { title, content, subject, visibility = 'only_me', tags = [], contentType = 'text' } = req.body;
  if (visibility === 'private') visibility = 'only_me';
  let allowedUserIds = req.body.allowedUserIds || [];

  if (visibility === 'specific') {
    const validObjectId = /^[0-9a-fA-F]{24}$/;
    if (!allowedUserIds.every(id => validObjectId.test(String(id)))) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid user ID in allowedUserIds' } });
    }
    allowedUserIds = [...new Set(allowedUserIds.map(String))].filter(id => id !== String(req.user._id));
    if (!allowedUserIds.length) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'allowedUserIds required when visibility is specific' } });
    }
    if (allowedUserIds.length > 50) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'allowedUserIds cannot exceed 50 users' } });
    }
    const partnerDocs = await PartnerRequest.findPartners(req.user._id);
    const partnerIdSet = new Set(partnerDocs.map(p =>
      p.sender._id.toString() === req.user._id.toString() ? p.receiver._id.toString() : p.sender._id.toString()
    ));
    const invalid = allowedUserIds.filter(id => !partnerIdSet.has(id));
    if (invalid.length) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'All allowedUserIds must be your partners' } });
    }
  } else {
    allowedUserIds = [];
  }

  let attachments = [];
  try {
    const raw = req.body.attachments;
    if (Array.isArray(raw)) {
      attachments = raw.map((a) => ({
        name: String(a.name || 'Attachment'),
        url: String(a.url || ''),
        type: ['image', 'document', 'video', 'audio', 'other'].includes(String(a.type)) ? String(a.type) : 'other',
        size: Number(a.size || 0),
        uploadedAt: a.uploadedAt ? new Date(a.uploadedAt) : new Date()
      })).filter((a) => a.url);
    }
  } catch (_err) { /* ignore */ }

  const note = new Note({
    title, content, author: req.user._id, subject,
    visibility, tags, contentType, attachments, allowedUserIds,
  });

  await note.save();
  await note.populate('author', 'username nickname profileImage institution');

  await cacheManager.invalidateUser(req.user._id);

  // Emit real-time new_note event to appropriate audience
  try {
    const io = req.app.get('io');
    if (io) {
      if (note.visibility === 'public') {
        io.emit(SOCKET_EVENTS.NEW_NOTE, note);
      } else if (note.visibility === 'partners') {
        const partners = await PartnerRequest.findPartners(req.user._id);
        const pids = partners.map(r =>
          r.sender._id.toString() === req.user._id.toString() ? r.receiver._id : r.sender._id
        );
        io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NEW_NOTE, note);
        pids.forEach(pid => io.to(`user_${pid}`).emit(SOCKET_EVENTS.NEW_NOTE, note));
      } else if (note.visibility === 'specific') {
        io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NEW_NOTE, note);
        (note.allowedUserIds || []).forEach(uid => io.to(`user_${uid}`).emit(SOCKET_EVENTS.NEW_NOTE, note));
      } else {
        io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NEW_NOTE, note);
      }
    }
  } catch (e) {
    console.error('Failed to emit new_note:', e?.message || e);
  }

  res.status(201).json({ success: true, message: 'Note created successfully', note });
};

// ── Preview (public) ────────────────────────────

const previewNote = async (req, res) => {
  const { id } = req.params;

  const note = await Note.findOne({
    _id: id,
    $or: [{ isDeleted: { $ne: true } }, { isDeleted: { $exists: false } }]
  }).populate('author', 'username nickname profileImage');

  if (!note) {
    return res.status(200).json({ success: true, exists: false });
  }

  const isPublic = note.visibility === 'public';

  res.status(200).json({
    success: true,
    exists: true,
    isPublic,
    requiresAuth: true,
    requiresPermission: note.visibility !== 'public',
    note: {
      id: note._id,
      title: note.title,
      subject: note.subject,
      snippet: note.content ? note.content.substring(0, 200) : '',
      visibility: note.visibility,
      createdAt: note.createdAt,
      author: {
        id: note.author?._id,
        nickname: note.author?.nickname || note.author?.username,
        profileImage: note.author?.profileImage
      },
      likeCount: note.likeCount || 0,
      commentCount: await Comment.countDocuments({ note: note._id }),
      saveCount: await Bookmark.countDocuments({ note: note._id })
    }
  });
};

// ── Get single note ─────────────────────────────

const getNote = async (req, res) => {
  const { id } = req.params;
  const note = await Note.findOne({
    _id: id,
    $or: [{ isDeleted: { $ne: true } }, { isDeleted: { $exists: false } }]
  }).populate('author', 'username nickname profileImage institution');

  if (!note) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' }
    });
  }

  if (!(await canAccessNote(req.user._id, note))) {
    return res.status(403).json({
      success: false,
      error: { code: 'ACCESS_RESTRICTED', message: 'You do not have permission to access this note' }
    });
  }

  // Add view if not the author
  if (String(note.author._id || note.author) !== String(req.user._id)) {
    await note.addView(req.user._id);
  }

  // Check if liked by me
  let likedByMe = false;
  try {
    const likeRecord = await mongoose.model('NoteLike').exists({ note: id, user: req.user._id });
    if (likeRecord) {
      likedByMe = true;
    } else if (Array.isArray(note.likes)) {
      likedByMe = note.likes.some(l =>
        (l.user && String(l.user) === String(req.user._id)) || String(l) === String(req.user._id)
      );
    }
  } catch (e) { console.error('Error checking like status:', e); }

  const isBookmarked = await Bookmark.exists({ note: id, user: req.user._id });

  const noteObj = note.toObject();
  noteObj.viewCount = typeof noteObj.viewCount === 'number' ? noteObj.viewCount : (Array.isArray(noteObj.views) ? noteObj.views.length : 0);

  res.status(200).json({
    success: true,
    note: { ...noteObj, likedByMe, isBookmarked: !!isBookmarked }
  });
};

// ── View tracking ───────────────────────────────

const viewNote = async (req, res) => {
  const { id } = req.params;
  console.log(`[NotesTrace] viewNote request for ID: ${id} from User: ${req.user._id}`);
  
  const note = await Note.findOne({ _id: id, isDeleted: { $ne: true } }).select('author viewCount');
  if (!note) {
    const existsAtAll = await Note.findById(id);
    console.log(`[NotesTrace] viewNote: Note ${id} ${existsAtAll ? 'EXISTS BUT IS DELETED (or missing isDeleted field)' : 'REALLY NOT FOUND'}`);
    return res.status(404).json({ success: false, error: { message: 'Note not found' } });
  }

  console.log(`[NotesTrace] viewNote: Found note by author ${note.author}. Current views: ${note.viewCount}`);

  // Author path: return fresh count
  if (note.author.equals(req.user._id)) {
    const freshAuthor = await Note.findOne({ _id: id, isDeleted: { $ne: true } }).select('viewCount').lean();
    return res.status(200).json({ success: true, viewCount: freshAuthor?.viewCount ?? note.viewCount });
  }

  // Atomic unique record
  const viewResult = await NoteView.updateOne(
    { note: note._id, viewer: req.user._id },
    { $setOnInsert: { note: note._id, viewer: req.user._id } },
    { upsert: true }
  );

  const isNewView = !!viewResult.upsertedId || (viewResult.upsertedCount && viewResult.upsertedCount > 0);

  if (isNewView) {
    const updated = await Note.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      { $inc: { viewCount: 1 } },
      { new: true, projection: { viewCount: 1 } }
    );
    if (!updated) return res.status(404).json({ success: false, error: { message: 'Note no longer available' } });
    return res.status(200).json({ success: true, viewCount: updated.viewCount });
  }

  const freshRepeat = await Note.findOne({ _id: id, isDeleted: { $ne: true } }).select('viewCount').lean();
  return res.status(200).json({ success: true, viewCount: freshRepeat?.viewCount ?? note.viewCount });
};

// ── Update ──────────────────────────────────────

const updateNote = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() }
    });
  }

  const { id } = req.params;
  const note = await Note.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!note) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' }
    });
  }

  if (note.author.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: { code: 'ACCESS_DENIED', message: 'You can only update your own notes' }
    });
  }

  const allowedUpdates = ['title', 'content', 'subject', 'visibility', 'tags', 'contentType', 'allowedUserIds'];
  const updates = {};
  allowedUpdates.forEach(field => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  if (updates.visibility === 'private') updates.visibility = 'only_me';

  const effectiveVisibility = updates.visibility || note.visibility;
  if (effectiveVisibility === 'specific') {
    let ids = updates.allowedUserIds || note.allowedUserIds || [];
    const validObjectId = /^[0-9a-fA-F]{24}$/;
    if (!ids.every(id => validObjectId.test(String(id)))) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid user ID in allowedUserIds' } });
    }
    ids = [...new Set(ids.map(String))].filter(id => id !== String(req.user._id));
    if (!ids.length) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'allowedUserIds required when visibility is specific' } });
    }
    if (ids.length > 50) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'allowedUserIds cannot exceed 50 users' } });
    }
    const partnerDocs = await PartnerRequest.findPartners(req.user._id);
    const partnerIdSet = new Set(partnerDocs.map(p =>
      p.sender._id.toString() === req.user._id.toString() ? p.receiver._id.toString() : p.sender._id.toString()
    ));
    const invalid = ids.filter(id => !partnerIdSet.has(id));
    if (invalid.length) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'All allowedUserIds must be your partners' } });
    }
    updates.allowedUserIds = ids;
  } else if (effectiveVisibility !== note.visibility) {
    updates.allowedUserIds = [];
  }

  Object.assign(note, updates);
  await note.save();
  await note.populate('author', 'username nickname profileImage institution');

  await cacheManager.invalidateUser(req.user._id);
  await cacheManager.invalidateUser('global');
  const { setCache } = require('../middleware/cache');
  await setCache(`note:${id}`, null, 0);

  try {
    const io = req.app.get('io');
    if (io) {
      if (note.visibility === 'public') {
        io.emit(SOCKET_EVENTS.NOTE_UPDATED, note);
      } else if (note.visibility === 'partners') {
        const partners = await PartnerRequest.findPartners(req.user._id);
        const pids = partners.map(r =>
          r.sender._id.toString() === req.user._id.toString() ? r.receiver._id : r.sender._id
        );
        io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NOTE_UPDATED, note);
        pids.forEach(pid => io.to(`user_${pid}`).emit(SOCKET_EVENTS.NOTE_UPDATED, note));
      } else if (note.visibility === 'specific') {
        io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NOTE_UPDATED, note);
        (note.allowedUserIds || []).forEach(uid => io.to(`user_${uid}`).emit(SOCKET_EVENTS.NOTE_UPDATED, note));
      } else {
        io.to(`user_${req.user._id}`).emit(SOCKET_EVENTS.NOTE_UPDATED, note);
      }
    }
  } catch (e) {
    console.error('Failed to emit note_updated:', e?.message || e);
  }

  res.status(200).json({ success: true, message: 'Note updated successfully', note });
};

// ── Delete ──────────────────────────────────────

const deleteNote = async (req, res) => {
  const { id } = req.params;
  const note = await Note.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!note) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' }
    });
  }

  if (note.author.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: { code: 'ACCESS_DENIED', message: 'You can only delete your own notes' }
    });
  }

  note.isDeleted = true;
  note.deletedAt = new Date();
  await note.save();

  await cacheManager.invalidateUser(req.user._id);
  const { setCache } = require('../middleware/cache');
  await setCache(`note:${id}`, null, 0);

  try {
    const io = req.app.get('io');
    if (io) {
      io.emit(SOCKET_EVENTS.NOTE_DELETED, { noteId: id });
    }
  } catch (e) {
    console.error('Failed to emit note_deleted:', e?.message || e);
  }

  res.status(200).json({ success: true, message: 'Note deleted successfully' });
};

// ── Bookmarks ───────────────────────────────────

const saveNote = async (req, res) => {
  const { id } = req.params;
  const note = await Note.findOne({ _id: id, isDeleted: { $ne: true } });
  if (!note) return res.status(404).json({ success: false, error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' } });

  await Bookmark.updateOne(
    { user: req.user._id, note: id },
    { $set: { user: req.user._id, note: id } },
    { upsert: true }
  );

  return res.status(200).json({ success: true, saved: true });
};

const unsaveNote = async (req, res) => {
  const { id } = req.params;
  await Bookmark.deleteOne({ user: req.user._id, note: id });
  return res.status(200).json({ success: true, saved: false });
};

const getSavedNotes = async (req, res) => {
  const bookmarks = await Bookmark.find({ user: req.user._id })
    .populate({
      path: 'note',
      populate: { path: 'author', select: 'username nickname profileImage' }
    })
    .sort({ createdAt: -1 });

  const notes = bookmarks
    .filter(b => b.note && (b.note.isDeleted === false || b.note.isDeleted === undefined))
    .map(b => {
      const n = b.note;
      return {
        _id: n._id,
        title: n.title,
        content: n.content,
        subject: n.subject,
        visibility: n.visibility,
        author: n.author,
        publishedAt: n.publishedAt,
        likeCount: n.likeCount || 0,
        viewCount: typeof n.viewCount === 'number' ? n.viewCount : (Array.isArray(n.views) ? n.views.length : 0),
        bookmarkedAt: b.createdAt
      };
    });

  return res.status(200).json({ success: true, notes });
};

// ── Likes ───────────────────────────────────────

const likeNote = async (req, res) => {
  const { id } = req.params;
  console.log(`[NotesTrace] likeNote request for ID: ${id} from User: ${req.user._id}`);

  const note = await Note.findOne({ _id: id, isDeleted: { $ne: true } });

  if (!note) {
    const existsAtAll = await Note.findById(id);
    console.log(`[NotesTrace] likeNote: Note ${id} ${existsAtAll ? 'EXISTS BUT IS DELETED (or missing isDeleted field)' : 'REALLY NOT FOUND'}`);
    return res.status(404).json({
      success: false,
      error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' }
    });
  }

  console.log(`[NotesTrace] likeNote: Found note. Checking access...`);

  if (!(await canAccessNote(req.user._id, note))) {
    console.log(`[NotesTrace] likeNote: Access RESTRICTED for User ${req.user._id}`);
    return res.status(403).json({
      success: false,
      error: { code: 'ACCESS_RESTRICTED', message: 'You do not have permission to like this note' }
    });
  }

  const isLiked = await note.isLikedByUser(req.user._id);

  try {
    if (isLiked) {
      await note.removeLike(req.user._id);
    } else {
      await note.addLike(req.user._id);
    }

    try {
      const io = req.app.get('io');
      if (io) {
        io.emit(SOCKET_EVENTS.NOTE_LIKED, { noteId: id, newLikeCount: note.likeCount, likedBy: req.user._id });
      }

      if (!isLiked && note.author.toString() !== req.user._id.toString()) {
        const senderName = req.user.nickname || req.user.username;
        notifyNoteLiked(io, req.user._id, note.author, senderName, note._id).catch(() => { });
      }
    } catch (e) {
      console.error('Failed to emit note_liked or create notification:', e?.message || e);
    }

    res.status(200).json({
      success: true,
      liked: !isLiked,
      likeCount: note.likeCount
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: { code: 'LIKE_ERROR', message: error.message }
    });
  }
};

const getNoteLikes = async (req, res) => {
  const { id } = req.params;
  const note = await Note.findOne({ _id: id, isDeleted: { $ne: true } }).populate('author');

  if (!note) {
    return res.status(404).json({ success: false, error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' } });
  }

  if (!(await canAccessNote(req.user._id, note))) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_RESTRICTED', message: 'You do not have permission to view likes for this note' } });
  }

  const NoteLikeModel = mongoose.model('NoteLike');
  const likes = await NoteLikeModel.find({ note: id })
    .populate('user', 'username nickname profileImage')
    .sort({ likedAt: -1 });

  const formattedLikes = likes.map(l => ({
    user: {
      id: l.user._id,
      username: l.user.username,
      nickname: l.user.nickname,
      profileImage: l.user.profileImage,
    },
    likedAt: l.likedAt
  }));

  return res.status(200).json({ success: true, likes: formattedLikes, likeCount: formattedLikes.length });
};

// ── Upload attachment ───────────────────────────

const uploadAttachment = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: { code: 'NO_FILE', message: 'No file uploaded' } });
  }
  try {
    console.log('Uploading file:', {
      name: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size
    });

    const isImage = req.file.mimetype.startsWith('image/');
    const isVideo = req.file.mimetype.startsWith('video/');

    let resource_type = 'raw';
    if (isImage) resource_type = 'image';
    else if (isVideo) resource_type = 'video';

    const uploadOptions = {
      folder: `studynest/notes/${req.user._id}`,
      resource_type,
      timeout: 120000,
      chunk_size: 6000000,
    };

    if (isImage) {
      uploadOptions.transformation = [
        { width: 1600, crop: 'limit' },
        { quality: 'auto' },
        { fetch_format: 'auto' }
      ];
    }

    console.log('Cloudinary upload options:', uploadOptions);

    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) {
            console.error('Cloudinary upload error:', error);
            reject(error);
          } else {
            console.log('Cloudinary upload success:', {
              url: result.secure_url,
              format: result.format,
              resource_type: result.resource_type
            });
            resolve(result);
          }
        }
      );
      uploadStream.end(req.file.buffer);
    });

    return res.status(200).json({
      success: true,
      attachment: {
        url: result.secure_url,
        type: isImage ? 'image' : isVideo ? 'video' : 'document',
        name: req.file.originalname,
        size: req.file.size
      }
    });
  } catch (e) {
    console.error('Upload attachment error:', e);
    return res.status(500).json({
      success: false,
      error: {
        code: 'UPLOAD_FAILED',
        message: `Failed to upload attachment: ${e.message || 'Unknown error'}`
      }
    });
  }
};

// ── Comments ────────────────────────────────────

const getComments = async (req, res) => {
  const { id } = req.params;

  const note = await Note.findById(id).populate('author');
  if (!note) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' }
    });
  }

  if (!(await canAccessNote(req.user._id, note))) {
    return res.status(403).json({
      success: false,
      error: { code: 'ACCESS_RESTRICTED', message: 'You do not have permission to view comments for this note' }
    });
  }

  const comments = await Comment.find({ note: id })
    .populate('author', 'username nickname profileImage')
    .populate('replies.author', 'username nickname profileImage')
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    comments: comments.map(c => {
      const likedByMe = Array.isArray(c.likes) && c.likes.some(l => String(l.user) === String(req.user._id));
      return ({
        id: c._id,
        content: c.content,
        author: {
          id: c.author._id,
          username: c.author.username,
          nickname: c.author.nickname,
          profileImage: c.author.profileImage,
        },
        likeCount: c.likeCount,
        likedByMe,
        replies: (c.replies || []).map(r => ({
          id: r._id,
          content: r.content,
          author: r.author,
          likeCount: Array.isArray(r.likes) ? r.likes.length : 0,
          likedByMe: Array.isArray(r.likes) && r.likes.some(l => String(l.user) === String(req.user._id)),
          createdAt: r.createdAt,
        })),
        createdAt: c.createdAt,
      });
    })
  });
};

const addComment = async (req, res) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input data', details: errors.array() }
    });
  }

  const { id } = req.params;
  const { content } = req.body;

  const note = await Note.findById(id).populate('author');
  if (!note) {
    return res.status(404).json({ success: false, error: { code: 'NOTE_NOT_FOUND', message: 'Note not found' } });
  }

  if (!(await canAccessNote(req.user._id, note))) {
    return res.status(403).json({ success: false, error: { code: 'ACCESS_RESTRICTED', message: 'You do not have permission to comment on this note' } });
  }

  const comment = await Comment.create({
    note: id,
    author: req.user._id,
    content,
  });

  await comment.populate('author', 'username nickname profileImage');

  try {
    const io = req.app.get('io');
    if (io) {
      io.emit(SOCKET_EVENTS.NEW_COMMENT, {
        noteId: id,
        comment: {
          id: comment._id,
          content: comment.content,
          author: {
            id: comment.author._id,
            username: comment.author.username,
            nickname: comment.author.nickname,
            profileImage: comment.author.profileImage,
          },
          likes: 0,
          replies: [],
          createdAt: comment.createdAt,
        }
      });
    }

    if (note.author._id.toString() !== req.user._id.toString()) {
      const senderName = req.user.nickname || req.user.username;
      notifyNoteCommented(io, req.user._id, note.author._id, senderName, note._id, content).catch(() => { });
    }
  } catch (e) {
    console.error('Failed to emit new_comment or create notification:', e?.message || e);
  }

  res.status(201).json({
    success: true,
    comment: {
      id: comment._id,
      content: comment.content,
      author: {
        id: comment.author._id,
        username: comment.author.username,
        nickname: comment.author.nickname,
        profileImage: comment.author.profileImage,
      },
      likes: 0,
      replies: [],
      createdAt: comment.createdAt,
    }
  });
};

module.exports = {
  getFeed,
  listNotes,
  createNote,
  previewNote,
  getNote,
  viewNote,
  updateNote,
  deleteNote,
  saveNote,
  unsaveNote,
  getSavedNotes,
  likeNote,
  getNoteLikes,
  uploadAttachment,
  getComments,
  addComment,
};
