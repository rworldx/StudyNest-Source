/**
 * Meeting State Service — unit tests
 *
 * Tests the in-memory meeting state management layer.
 * Redis persistence is tested indirectly (write-through is fire-and-forget).
 */

const {
  getRoom,
  setRoom,
  hasRoom,
  deleteRoom,
  getRoomState,
  addParticipant,
  removeParticipant,
  updateParticipant,
  setRoomHostId,
} = require('../services/meetingStateService');

// Clean up between tests
afterEach(() => {
  // Delete any rooms created during tests
  const { getAllRooms } = require('../services/meetingStateService');
  const rooms = getAllRooms();
  for (const key of rooms.keys()) {
    deleteRoom(key);
  }
});

describe('Meeting State Service', () => {
  const ROOM_ID = 'test-room-123';

  function createTestRoom(overrides = {}) {
    const room = {
      id: ROOM_ID,
      hostId: 'host-user-1',
      isLocked: false,
      participants: new Map(),
      recording: { isRecording: false, startedAt: null },
      ...overrides,
    };
    setRoom(ROOM_ID, room);
    return room;
  }

  // ── Basic CRUD ──

  describe('setRoom / getRoom / hasRoom / deleteRoom', () => {
    it('should store and retrieve a room', () => {
      createTestRoom();

      expect(hasRoom(ROOM_ID)).toBe(true);
      const room = getRoom(ROOM_ID);
      expect(room).not.toBeNull();
      expect(room.id).toBe(ROOM_ID);
      expect(room.hostId).toBe('host-user-1');
    });

    it('should return null for non-existent room', () => {
      expect(getRoom('nonexistent')).toBeNull();
      expect(hasRoom('nonexistent')).toBe(false);
    });

    it('should delete a room', () => {
      createTestRoom();
      expect(deleteRoom(ROOM_ID)).toBe(true);
      expect(getRoom(ROOM_ID)).toBeNull();
      expect(hasRoom(ROOM_ID)).toBe(false);
    });

    it('should return false when deleting non-existent room', () => {
      expect(deleteRoom('nonexistent')).toBe(false);
    });

    it('should handle null/undefined roomId gracefully', () => {
      expect(getRoom(null)).toBeNull();
      expect(getRoom(undefined)).toBeNull();
      expect(hasRoom(null)).toBe(false);
      expect(deleteRoom(null)).toBe(false);
    });
  });

  // ── getRoomState ──

  describe('getRoomState', () => {
    it('should return room with participantsArray', () => {
      createTestRoom();
      addParticipant(ROOM_ID, 'user-1', { userId: 'user-1', role: 'host' });
      addParticipant(ROOM_ID, 'user-2', { userId: 'user-2', role: 'participant' });

      const state = getRoomState(ROOM_ID);
      expect(state).not.toBeNull();
      expect(Array.isArray(state.participantsArray)).toBe(true);
      expect(state.participantsArray).toHaveLength(2);
    });

    it('should return null for non-existent room', () => {
      expect(getRoomState('nonexistent')).toBeNull();
    });
  });

  // ── Participant management ──

  describe('addParticipant', () => {
    it('should add a participant to an existing room', () => {
      createTestRoom();

      const result = addParticipant(ROOM_ID, 'user-1', {
        userId: 'user-1',
        username: 'testuser',
        role: 'participant',
        isAudioOn: true,
        isVideoOn: true,
      });

      expect(result).toBe(true);
      const room = getRoom(ROOM_ID);
      expect(room.participants.has('user-1')).toBe(true);
      expect(room.participants.get('user-1').username).toBe('testuser');
    });

    it('should return false for non-existent room', () => {
      expect(addParticipant('nonexistent', 'user-1', {})).toBe(false);
    });
  });

  describe('removeParticipant', () => {
    it('should remove a participant from a room', () => {
      createTestRoom();
      addParticipant(ROOM_ID, 'user-1', { userId: 'user-1', role: 'participant' });

      const result = removeParticipant(ROOM_ID, 'user-1');
      expect(result).toBe(true);

      const room = getRoom(ROOM_ID);
      expect(room.participants.has('user-1')).toBe(false);
    });

    it('should return false for non-existent participant', () => {
      createTestRoom();
      expect(removeParticipant(ROOM_ID, 'nonexistent')).toBe(false);
    });

    it('should return false for non-existent room', () => {
      expect(removeParticipant('nonexistent', 'user-1')).toBe(false);
    });
  });

  describe('updateParticipant', () => {
    it('should update participant fields', () => {
      createTestRoom();
      addParticipant(ROOM_ID, 'user-1', {
        userId: 'user-1',
        role: 'participant',
        isAudioOn: true,
        isVideoOn: true,
      });

      const updated = updateParticipant(ROOM_ID, 'user-1', { isAudioOn: false });
      expect(updated).not.toBeNull();
      expect(updated.isAudioOn).toBe(false);
      expect(updated.isVideoOn).toBe(true); // unchanged

      // Verify persistence in Map
      const room = getRoom(ROOM_ID);
      expect(room.participants.get('user-1').isAudioOn).toBe(false);
    });

    it('should update role', () => {
      createTestRoom();
      addParticipant(ROOM_ID, 'user-1', { userId: 'user-1', role: 'participant' });

      updateParticipant(ROOM_ID, 'user-1', { role: 'co-host' });

      const room = getRoom(ROOM_ID);
      expect(room.participants.get('user-1').role).toBe('co-host');
    });

    it('should return null for non-existent participant', () => {
      createTestRoom();
      expect(updateParticipant(ROOM_ID, 'nonexistent', { role: 'host' })).toBeNull();
    });

    it('should return null for non-existent room', () => {
      expect(updateParticipant('nonexistent', 'user-1', {})).toBeNull();
    });
  });

  // ── Complex scenarios ──

  describe('host transfer scenario', () => {
    it('should handle host leaving and new host assignment', () => {
      createTestRoom({ hostId: 'host-1' });
      addParticipant(ROOM_ID, 'host-1', { userId: 'host-1', role: 'host', joinedAt: new Date(Date.now() - 60000) });
      addParticipant(ROOM_ID, 'user-2', { userId: 'user-2', role: 'co-host', joinedAt: new Date(Date.now() - 30000) });
      addParticipant(ROOM_ID, 'user-3', { userId: 'user-3', role: 'participant', joinedAt: new Date() });

      // Host leaves
      removeParticipant(ROOM_ID, 'host-1');
      const room = getRoom(ROOM_ID);
      expect(room.participants.size).toBe(2);
      expect(room.participants.has('host-1')).toBe(false);

      // Promote co-host
      room.hostId = 'user-2';
      updateParticipant(ROOM_ID, 'user-2', { role: 'host' });

      expect(room.hostId).toBe('user-2');
      expect(room.participants.get('user-2').role).toBe('host');
    });
  });

  describe('mute all scenario', () => {
    it('should mute all non-host participants', () => {
      createTestRoom({ hostId: 'host-1' });
      addParticipant(ROOM_ID, 'host-1', { userId: 'host-1', role: 'host', isAudioOn: true });
      addParticipant(ROOM_ID, 'user-2', { userId: 'user-2', role: 'participant', isAudioOn: true });
      addParticipant(ROOM_ID, 'user-3', { userId: 'user-3', role: 'participant', isAudioOn: true });

      const room = getRoom(ROOM_ID);
      for (const [pId] of room.participants.entries()) {
        const p = room.participants.get(pId);
        if (pId !== 'host-1' && p.role !== 'host') {
          updateParticipant(ROOM_ID, pId, { isAudioOn: false });
        }
      }

      expect(room.participants.get('host-1').isAudioOn).toBe(true);
      expect(room.participants.get('user-2').isAudioOn).toBe(false);
      expect(room.participants.get('user-3').isAudioOn).toBe(false);
    });
  });

  // ── setRoomHostId ──

  describe('setRoomHostId', () => {
    it('should update the host and persist', () => {
      createTestRoom({ hostId: 'host-1' });

      const result = setRoomHostId(ROOM_ID, 'new-host');
      expect(result).toBe(true);

      const room = getRoom(ROOM_ID);
      expect(room.hostId).toBe('new-host');
    });

    it('should return false for non-existent room', () => {
      expect(setRoomHostId('nonexistent', 'host-1')).toBe(false);
    });

    it('should work in a host transfer scenario', () => {
      createTestRoom({ hostId: 'host-1' });
      addParticipant(ROOM_ID, 'host-1', { userId: 'host-1', role: 'host' });
      addParticipant(ROOM_ID, 'user-2', { userId: 'user-2', role: 'co-host' });

      // Host leaves, promote co-host
      removeParticipant(ROOM_ID, 'host-1');
      setRoomHostId(ROOM_ID, 'user-2');
      updateParticipant(ROOM_ID, 'user-2', { role: 'host' });

      const room = getRoom(ROOM_ID);
      expect(room.hostId).toBe('user-2');
      expect(room.participants.get('user-2').role).toBe('host');
      expect(room.participants.has('host-1')).toBe(false);
    });
  });

  describe('room cleanup', () => {
    it('should clean up room when last participant leaves', () => {
      createTestRoom();
      addParticipant(ROOM_ID, 'user-1', { userId: 'user-1', role: 'host' });

      removeParticipant(ROOM_ID, 'user-1');
      const room = getRoom(ROOM_ID);
      expect(room.participants.size).toBe(0);

      // In real code, socketHandlers checks size === 0 and calls deleteRoom
      deleteRoom(ROOM_ID);
      expect(hasRoom(ROOM_ID)).toBe(false);
    });
  });
});
