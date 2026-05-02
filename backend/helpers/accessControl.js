const PartnerRequest = require('../models/PartnerRequest');

/**
 * Check if a user can access a note based on visibility rules.
 * Author always has access.
 */
async function canAccessNote(userId, note) {
  const authorId = String(note.author?._id || note.author);
  if (authorId === String(userId)) return true;

  switch (note.visibility) {
    case 'public':
      return true;
    case 'partners':
      return PartnerRequest.arePartners(userId, authorId);
    case 'specific':
      return (note.allowedUserIds || []).some(uid => String(uid) === String(userId));
    case 'only_me':
    default:
      return false;
  }
}

/**
 * Check if a user can access a session based on visibility rules.
 * Creator and existing participants always have access.
 */
async function canAccessSession(userId, session) {
  const creatorId = String(session.creator?._id || session.creator);
  if (creatorId === String(userId)) return true;

  const isParticipant = (session.participants || []).some(p => {
    const pUserId = p.user?._id || p.user;
    return String(pUserId) === String(userId);
  });
  if (isParticipant) return true;

  switch (session.type) {
    case 'public':
      return true;
    case 'partners':
      return PartnerRequest.arePartners(userId, creatorId);
    case 'specific':
      return (session.allowedUserIds || []).some(uid => String(uid) === String(userId));
    default:
      return false;
  }
}

/**
 * Check if a user can join a session (stricter than view access).
 * Public: anyone. Partners: must be partner of creator. Specific: must be in allowedUserIds.
 */
async function canJoinSession(userId, session) {
  const creatorId = String(session.creator?._id || session.creator);
  if (creatorId === String(userId)) return true;

  switch (session.type) {
    case 'public':
      return true;
    case 'partners':
      return PartnerRequest.arePartners(userId, creatorId);
    case 'specific':
      return (session.allowedUserIds || []).some(uid => String(uid) === String(userId));
    default:
      return false;
  }
}

module.exports = { canAccessNote, canAccessSession, canJoinSession };
