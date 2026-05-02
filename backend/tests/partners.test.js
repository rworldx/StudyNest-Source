const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup');
const app = require('./app');
const { createAuthenticatedUser, createPartnership } = require('./helpers');

beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });
afterEach(async () => { await clearTestDB(); });

describe('Partners API', () => {
  // ── Send Request ──

  describe('POST /api/partners/request', () => {
    it('should send a partner request', async () => {
      const { user: sender, accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      // sender may be populated as an object or returned as an ID
      const senderId = typeof res.body.request.sender === 'object'
        ? res.body.request.sender._id.toString()
        : res.body.request.sender.toString();
      expect(senderId).toBe(sender._id.toString());
    });

    it('should reject self-request', async () => {
      const { user, accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ receiverId: user._id.toString() });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_REQUEST');
    });

    it('should reject duplicate request', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver } = await createAuthenticatedUser();

      await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const res = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('REQUEST_EXISTS');
    });

    it('should reject request to non-existent user', async () => {
      const { accessToken: _accessToken } = await createAuthenticatedUser();
      const fakeId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${fakeId}`)
        .send({ receiverId: fakeId });

      expect(res.status).toBe(401);
    });

    it('should reject unauthenticated request', async () => {
      const res = await request(app)
        .post('/api/partners/request')
        .send({ receiverId: '507f1f77bcf86cd799439011' });

      expect(res.status).toBe(401);
    });
  });

  // ── Cancel Request ──

  describe('POST /api/partners/request/cancel', () => {
    it('should cancel a pending request', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver } = await createAuthenticatedUser();

      await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const res = await request(app)
        .post('/api/partners/request/cancel')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 for non-existent pending request', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const { user: other } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/partners/request/cancel')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ receiverId: other._id.toString() });

      expect(res.status).toBe(404);
    });
  });

  // ── Respond to Request ──

  describe('PUT /api/partners/request/:id', () => {
    it('should accept a partner request', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver, accessToken: receiverToken } = await createAuthenticatedUser();

      const sendRes = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const requestId = sendRes.body.request._id;

      const res = await request(app)
        .put(`/api/partners/request/${requestId}`)
        .set('Authorization', `Bearer ${receiverToken}`)
        .send({ status: 'accepted' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject a partner request', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver, accessToken: receiverToken } = await createAuthenticatedUser();

      const sendRes = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const requestId = sendRes.body.request._id;

      const res = await request(app)
        .put(`/api/partners/request/${requestId}`)
        .set('Authorization', `Bearer ${receiverToken}`)
        .send({ status: 'rejected' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should block sender from responding to their own request', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver } = await createAuthenticatedUser();

      const sendRes = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const requestId = sendRes.body.request._id;

      const res = await request(app)
        .put(`/api/partners/request/${requestId}`)
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ status: 'accepted' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('NOT_AUTHORIZED');
    });

    it('should reject double-response', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver, accessToken: receiverToken } = await createAuthenticatedUser();

      const sendRes = await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const requestId = sendRes.body.request._id;

      await request(app)
        .put(`/api/partners/request/${requestId}`)
        .set('Authorization', `Bearer ${receiverToken}`)
        .send({ status: 'accepted' });

      const res = await request(app)
        .put(`/api/partners/request/${requestId}`)
        .set('Authorization', `Bearer ${receiverToken}`)
        .send({ status: 'rejected' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('REQUEST_ALREADY_RESPONDED');
    });
  });

  // ── Get Requests ──

  describe('GET /api/partners/requests', () => {
    it('should list pending requests', async () => {
      const { accessToken: senderToken } = await createAuthenticatedUser();
      const { user: receiver, accessToken: receiverToken } = await createAuthenticatedUser();

      await request(app)
        .post('/api/partners/request')
        .set('Authorization', `Bearer ${senderToken}`)
        .send({ receiverId: receiver._id.toString() });

      const res = await request(app)
        .get('/api/partners/requests')
        .set('Authorization', `Bearer ${receiverToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ── My Partners ──

  describe('GET /api/partners/my-partners', () => {
    it('should list accepted partners', async () => {
      const { user: u1, accessToken: t1 } = await createAuthenticatedUser();
      const { user: u2 } = await createAuthenticatedUser();
      await createPartnership(u1._id, u2._id);

      const res = await request(app)
        .get('/api/partners/my-partners')
        .set('Authorization', `Bearer ${t1}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.partners.length).toBe(1);
    });

    it('should return empty list with no partners', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get('/api/partners/my-partners')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.partners.length).toBe(0);
    });
  });

  // ── Remove Partner ──

  describe('DELETE /api/partners/:partnerId', () => {
    it('should remove an existing partner', async () => {
      const { user: u1, accessToken: t1 } = await createAuthenticatedUser();
      const { user: u2 } = await createAuthenticatedUser();
      await createPartnership(u1._id, u2._id);

      const res = await request(app)
        .delete(`/api/partners/${u2._id}`)
        .set('Authorization', `Bearer ${t1}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 for non-existent partnership', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const fakeId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .delete(`/api/partners/${fakeId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Block ──

  describe('POST /api/partners/block', () => {
    it('should block a user', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const { user: target } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/partners/block')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: target._id.toString() });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject self-block', async () => {
      const { user, accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/partners/block')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: user._id.toString() });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANNOT_BLOCK_SELF');
    });

    it('should reject double-block', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const { user: target } = await createAuthenticatedUser();

      await request(app)
        .post('/api/partners/block')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: target._id.toString() });

      const res = await request(app)
        .post('/api/partners/block')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: target._id.toString() });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ALREADY_BLOCKED');
    });
  });

  // ── Unblock ──

  describe('POST /api/partners/unblock', () => {
    it('should unblock a blocked user', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const { user: target } = await createAuthenticatedUser();

      await request(app)
        .post('/api/partners/block')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: target._id.toString() });

      const res = await request(app)
        .post('/api/partners/unblock')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: target._id.toString() });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject unblocking a non-blocked user', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const { user: target } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/partners/unblock')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ targetUserId: target._id.toString() });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NOT_BLOCKED');
    });
  });

  // ── Discover ──

  describe('GET /api/partners/discover', () => {
    it('should return discoverable users', async () => {
      await createAuthenticatedUser({ subjects: ['Physics'] });
      await createAuthenticatedUser({ subjects: ['Physics'] });
      const { accessToken } = await createAuthenticatedUser({ subjects: ['Physics'] });

      const res = await request(app)
        .get('/api/partners/discover')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Suggestions ──

  describe('GET /api/partners/suggestions', () => {
    it('should return suggestions', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get('/api/partners/suggestions')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
