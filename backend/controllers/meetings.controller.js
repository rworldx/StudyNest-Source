/**
 * Meetings Controller — create, list, join, leave, host actions, end
 *
 * Extracted from routes/meetings.js. Route definitions stay in meetings.js;
 * this file owns the handler logic only.
 */

const { validationResult } = require('express-validator');
const Meeting = require('../models/Meeting');
const { getRoom, deleteRoom, getRoomState, updateParticipant, removeParticipant } = require('../services/meetingStateService');
const { SOCKET_EVENTS } = require('../constants/socketEvents');

// ── Helpers ──

const checkHostPermissions = async (meetingId, userId) => {
  const roomState = getRoom(meetingId);
  if (!roomState) {
    throw new Error('Meeting not found or inactive in memory');
  }

  const isHost = roomState.hostId === userId;
  const participant = roomState.participants.get(userId);
  const isCoHost = participant && participant.role === 'co-host';

  if (!isHost && !isCoHost) {
    throw new Error('Insufficient permissions');
  }

  return { roomState, isHost, isCoHost };
};

// ── Handlers ──

/**
 * POST /api/meetings/create
 */
async function create(req, res) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const {
      title,
      description,
      scheduledFor,
      isPublic = false,
      password,
      settings = {}
    } = req.body;

    const hostName = req.user.nickname || req.user.username || req.user.email || req.user._id.toString();
    const meeting = new Meeting({
      title,
      description,
      hostId: req.user._id,
      hostUsername: hostName,
      scheduledFor: scheduledFor ? new Date(scheduledFor) : undefined,
      isPublic,
      password: password ? password : undefined,
      settings: {
        ...settings,
        isLocked: password ? true : false
      }
    });

    meeting.participants.push({
      userId: req.user._id,
      username: hostName,
      role: 'host',
      joinedAt: new Date()
    });

    await meeting.save();
    await meeting.populate('hostId', 'username nickname email profileImage');

    res.status(201).json({
      success: true,
      message: 'Meeting created successfully',
      data: {
        meeting: {
          id: meeting._id,
          roomId: meeting.roomId,
          title: meeting.title,
          description: meeting.description,
          host: meeting.hostId,
          participants: meeting.participants,
          settings: meeting.settings,
          status: meeting.status,
          scheduledFor: meeting.scheduledFor,
          createdAt: meeting.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Error creating meeting:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create meeting',
      error: error.message
    });
  }
}

/**
 * GET /api/meetings/my-meetings
 */
async function myMeetings(req, res) {
  try {
    const { limit = 10, status } = req.query;

    let query = {
      $or: [
        { hostId: req.user.id },
        { 'participants.userId': req.user.id }
      ]
    };

    if (status) {
      query.status = status;
    }

    const meetings = await Meeting.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('hostId', 'username nickname email profileImage')
      .populate('participants.userId', 'username nickname email profileImage')
      .select('title description roomId status participants createdAt startedAt endedAt duration');

    res.status(200).json({
      success: true,
      data: { meetings }
    });
  } catch (error) {
    console.error('Error fetching meetings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch meetings',
      error: error.message
    });
  }
}

/**
 * GET /api/meetings/:roomId/join
 */
async function join(req, res) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid room ID',
        errors: errors.array()
      });
    }

    const { roomId } = req.params;
    const { password } = req.query;

    const meeting = await Meeting.findByRoomId(roomId);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    if (meeting.status === 'ended') {
      return res.status(410).json({
        success: false,
        message: 'Meeting has ended'
      });
    }

    if (meeting.settings.isLocked && meeting.password) {
      if (!password || password !== meeting.password) {
        return res.status(401).json({
          success: false,
          message: 'Invalid password'
        });
      }
    }

    const roomState = getRoomState(meeting._id.toString());
    const activeParticipants = roomState ? roomState.participantsArray : [];

    let userRole = 'viewer';
    if (meeting.hostId.toString() === req.user.id) {
      userRole = 'host';
    } else if (roomState && roomState.participants.has(req.user.id)) {
      userRole = roomState.participants.get(req.user.id).role;
    } else {
      userRole = 'member';
    }

    res.status(200).json({
      success: true,
      message: 'Successfully authorized to join meeting',
      data: {
        meeting: {
          id: meeting._id,
          roomId: meeting.roomId,
          title: meeting.title,
          description: meeting.description,
          host: meeting.hostId,
          participants: activeParticipants,
          settings: meeting.settings,
          status: meeting.status,
          userRole: userRole
        }
      }
    });
  } catch (error) {
    console.error('Error joining meeting:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to join meeting',
      error: error.message
    });
  }
}

/**
 * POST /api/meetings/:roomId/leave
 */
async function leave(_req, res) {
  try {
    res.status(200).json({
      success: true,
      message: 'Successfully left meeting (handled via Socket lifecycle)'
    });
  } catch (error) {
    console.error('Error leaving meeting:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to leave meeting',
      error: error.message
    });
  }
}

/**
 * POST /api/meetings/:roomId/mute
 */
async function mute(req, res) {
  try {
    const { roomId } = req.params;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({
        success: false,
        message: 'Target user ID is required'
      });
    }

    const meeting = await Meeting.findByRoomId(roomId);
    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    const meetingId = meeting._id.toString();
    await checkHostPermissions(meetingId, req.user.id);

    updateParticipant(meetingId, targetUserId, { isAudioOn: false });

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.FORCE_MUTE, { meetingId });
      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_AUDIO_CHANGED, {
        userId: targetUserId,
        isAudioOn: false,
        meetingId
      });
    }

    res.status(200).json({
      success: true,
      message: 'Participant muted successfully'
    });
  } catch (error) {
    console.error('Error muting participant:', error);

    if (error.message === 'Insufficient permissions') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to mute participants'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to mute participant',
      error: error.message
    });
  }
}

/**
 * POST /api/meetings/:roomId/remove
 */
async function remove(req, res) {
  try {
    const { roomId } = req.params;
    const { targetUserId, reason } = req.body;

    if (!targetUserId) {
      return res.status(400).json({
        success: false,
        message: 'Target user ID is required'
      });
    }

    const meeting = await Meeting.findByRoomId(roomId);
    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    const meetingId = meeting._id.toString();
    const { roomState } = await checkHostPermissions(meetingId, req.user.id);

    if (roomState.hostId === targetUserId) {
      return res.status(403).json({
        success: false,
        message: 'Cannot remove meeting host'
      });
    }

    removeParticipant(meetingId, targetUserId);

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.REMOVED_FROM_MEETING, { meetingId });
      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_REMOVED, {
        userId: targetUserId,
        meetingId
      });
    }

    res.status(200).json({
      success: true,
      message: 'Participant removed successfully',
      data: { reason: reason || 'Removed by host' }
    });
  } catch (error) {
    console.error('Error removing participant:', error);

    if (error.message === 'Insufficient permissions') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to remove participants'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to remove participant',
      error: error.message
    });
  }
}

/**
 * POST /api/meetings/:roomId/promote
 */
async function promote(req, res) {
  try {
    const { roomId } = req.params;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({
        success: false,
        message: 'Target user ID is required'
      });
    }

    const meeting = await Meeting.findByRoomId(roomId);
    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    const meetingId = meeting._id.toString();
    const { roomState, isHost } = await checkHostPermissions(meetingId, req.user.id);

    if (!isHost) {
      return res.status(403).json({
        success: false,
        message: 'Only the host can promote participants'
      });
    }

    const targetP = roomState.participants.get(targetUserId);
    if (!targetP) {
      return res.status(404).json({ success: false, message: 'Participant not in memory' });
    }
    updateParticipant(meetingId, targetUserId, { role: 'co-host' });

    const io = req.app.get('io');
    if (io) {
      io.to(`user_${targetUserId}`).emit(SOCKET_EVENTS.ROLE_UPDATED, {
        meetingId,
        newRole: 'co-host'
      });
      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.PARTICIPANT_PROMOTED, {
        userId: targetUserId,
        role: 'co-host',
        meetingId
      });
    }

    res.status(200).json({
      success: true,
      message: 'Participant promoted to co-host successfully'
    });
  } catch (error) {
    console.error('Error promoting participant:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to promote participant',
      error: error.message
    });
  }
}

/**
 * POST /api/meetings/:roomId/end
 */
async function end(req, res) {
  try {
    const { roomId } = req.params;

    const meeting = await Meeting.findByRoomId(roomId);
    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    const meetingId = meeting._id.toString();
    const roomState = getRoom(meetingId);

    if (!roomState || roomState.hostId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the host or active valid memory state can end the meeting'
      });
    }

    deleteRoom(meetingId);

    const io = req.app.get('io');
    if (io) {
      io.to(`meeting_${meetingId}`).emit(SOCKET_EVENTS.MEETING_ENDED_BY_HOST, { meetingId });

      const sockets = await io.in(`meeting_${meetingId}`).fetchSockets();
      sockets.forEach(s => {
        s.leave(`meeting_${meetingId}`);
        if (s.meetingId === meetingId) s.meetingId = null;
      });
    }

    res.status(200).json({
      success: true,
      message: 'Meeting ended successfully in memory'
    });
  } catch (error) {
    console.error('Error ending meeting:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to end meeting',
      error: error.message
    });
  }
}

module.exports = { create, myMeetings, join, leave, mute, remove, promote, end };
