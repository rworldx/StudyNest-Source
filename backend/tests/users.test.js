const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup');
const app = require('./app');
const { createUser, createAuthenticatedUser } = require('./helpers');

beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });
afterEach(async () => { await clearTestDB(); });

describe('Users API', () => {
  // ── Get Profile ──

  describe('GET /api/users/profile/:id', () => {
    it('should return user profile by ID', async () => {
      const { user: target } = await createUser({ username: 'targetuser', nickname: 'Target' });
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get(`/api/users/profile/${target._id}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.username).toBe('targetuser');
    });

    it('should reject unauthenticated request', async () => {
      const { user: target } = await createUser();

      const res = await request(app)
        .get(`/api/users/profile/${target._id}`);

      expect(res.status).toBe(401);
    });

    it('should return 404 for non-existent user', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const fakeId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .get(`/api/users/profile/${fakeId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Update Profile ──

  describe('PUT /api/users/profile', () => {
    it('should update own profile', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ nickname: 'Updated Name', bio: 'New bio text' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.nickname).toBe('Updated Name');
    });

    it('should reject bio exceeding max length', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ bio: 'x'.repeat(501) });

      expect(res.status).toBe(400);
    });

    it('should reject invalid level value', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ level: 'expert' });

      expect(res.status).toBe(400);
    });
  });

  // ── Search Users ──

  describe('GET /api/users/search', () => {
    it('should search users by query', async () => {
      await createUser({ username: 'alice_math', subjects: ['Mathematics'] });
      await createUser({ username: 'bob_science', subjects: ['Science'] });
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get('/api/users/search?q=alice')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject unauthenticated search', async () => {
      const res = await request(app).get('/api/users/search?q=test');
      expect(res.status).toBe(401);
    });
  });

  // ── Stats ──

  describe('GET /api/users/stats', () => {
    it('should return user stats when authenticated', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get('/api/users/stats')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Preferences ──

  describe('PUT /api/users/preferences', () => {
    it('should update user preferences', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .put('/api/users/preferences')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ preferences: { theme: 'dark', language: 'en' } });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject missing preferences object', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .put('/api/users/preferences')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('MISSING_PREFERENCES');
    });
  });

  // ── Online Status ──

  describe('PUT /api/users/online-status', () => {
    it('should update online status', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .put('/api/users/online-status')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ isOnline: true });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
