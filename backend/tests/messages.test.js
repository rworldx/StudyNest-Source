const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup');
const app = require('./app');
const { createAuthenticatedUser, createPartnerPair } = require('./helpers');

beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });
afterEach(async () => { await clearTestDB(); });

describe('Messages API', () => {
  // ── Create Conversation ──

  describe('POST /api/conversations', () => {
    it('should create a direct conversation between partners', async () => {
      const { token1, user2 } = await createPartnerPair();

      const res = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.conversation).toBeDefined();
      expect(res.body.conversation.type).toBe('direct');
    });

    it('should return existing conversation for same pair (idempotent)', async () => {
      const { token1, user2 } = await createPartnerPair();

      const res1 = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const res2 = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      expect(res1.body.conversation._id).toBe(res2.body.conversation._id);
    });

    it('should create a group conversation', async () => {
      const { accessToken: t1 } = await createAuthenticatedUser();
      const { user: u2 } = await createAuthenticatedUser();
      const { user: u3 } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${t1}`)
        .send({
          type: 'group',
          name: 'Study Group',
          participantIds: [u2._id.toString(), u3._id.toString()],
        });

      expect(res.status).toBe(201);
      expect(res.body.conversation.type).toBe('group');
      expect(res.body.conversation.name).toBe('Study Group');
    });

    it('should reject unauthenticated conversation creation', async () => {
      const res = await request(app)
        .post('/api/conversations')
        .send({ participantId: '507f1f77bcf86cd799439011' });

      expect(res.status).toBe(401);
    });
  });

  // ── List Conversations ──

  describe('GET /api/conversations', () => {
    it('should list conversations for authenticated user', async () => {
      const { token1, user2 } = await createPartnerPair();

      // Create a conversation first
      await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const res = await request(app)
        .get('/api/conversations')
        .set('Authorization', `Bearer ${token1}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.conversations)).toBe(true);
    });

    it('should reject unauthenticated list', async () => {
      const res = await request(app).get('/api/conversations');
      expect(res.status).toBe(401);
    });
  });

  // ── Get Conversation ──

  describe('GET /api/conversations/:id', () => {
    it('should return conversation for participant', async () => {
      const { token1, user2 } = await createPartnerPair();
      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .get(`/api/conversations/${convId}`)
        .set('Authorization', `Bearer ${token1}`);

      expect(res.status).toBe(200);
      expect(res.body.conversation._id).toBe(convId);
    });

    it('should reject non-participant access', async () => {
      const { token1, user2 } = await createPartnerPair();
      const { accessToken: outsiderToken } = await createAuthenticatedUser();

      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .get(`/api/conversations/${convId}`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.status).toBe(403);
    });
  });

  // ── Send Message ──

  describe('POST /api/conversations/:id/messages', () => {
    it('should send a message in a conversation between partners', async () => {
      const { token1, user2 } = await createPartnerPair();
      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ content: 'Hello partner!' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message.content).toBe('Hello partner!');
    });

    it('should reject empty message content', async () => {
      const { token1, user2 } = await createPartnerPair();
      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ content: '' });

      expect(res.status).toBe(400);
    });

    it('should reject message from non-participant', async () => {
      const { token1, user2 } = await createPartnerPair();
      const { accessToken: outsiderToken } = await createAuthenticatedUser();

      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${outsiderToken}`)
        .send({ content: 'Intruder!' });

      expect(res.status).toBe(403);
    });
  });

  // ── Get Messages ──

  describe('GET /api/conversations/:id/messages', () => {
    it('should return messages for a conversation', async () => {
      const { token1, user2 } = await createPartnerPair();
      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      // Send a message first
      await request(app)
        .post(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ content: 'Test message' });

      const res = await request(app)
        .get(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${token1}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.messages)).toBe(true);
      expect(res.body.messages.length).toBeGreaterThanOrEqual(1);
    });

    it('should reject non-participant fetching messages', async () => {
      const { token1, user2 } = await createPartnerPair();
      const { accessToken: outsiderToken } = await createAuthenticatedUser();

      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .get(`/api/conversations/${convId}/messages`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.status).toBe(403);
    });
  });

  // ── Mark All Read ──

  describe('PUT /api/conversations/mark-all-read', () => {
    it('should mark all messages as read', async () => {
      const { token1 } = await createPartnerPair();

      const res = await request(app)
        .put('/api/conversations/mark-all-read')
        .set('Authorization', `Bearer ${token1}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Conversation Settings ──

  describe('PUT /api/conversations/:id/settings', () => {
    it('should update conversation settings (mute, pin, archive)', async () => {
      const { token1, user2 } = await createPartnerPair();
      const createRes = await request(app)
        .post('/api/conversations')
        .set('Authorization', `Bearer ${token1}`)
        .send({ participantId: user2._id.toString() });

      const convId = createRes.body.conversation._id;

      const res = await request(app)
        .put(`/api/conversations/${convId}/settings`)
        .set('Authorization', `Bearer ${token1}`)
        .send({ isMuted: true, isPinned: true });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
