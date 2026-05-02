const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup');
const app = require('./app');
const { createAuthenticatedUser } = require('./helpers');

beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });
afterEach(async () => { await clearTestDB(); });

/** Helper: create a session via the API */
async function createSessionViaAPI(token, overrides = {}) {
  const defaults = {
    title: 'Test Study Session',
    subject: 'Mathematics',
    scheduledFor: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
    durationMinutes: 60,
  };
  return request(app)
    .post('/api/sessions')
    .set('Authorization', `Bearer ${token}`)
    .send({ ...defaults, ...overrides });
}

describe('Sessions API', () => {
  // ── Create Session ──

  describe('POST /api/sessions', () => {
    it('should create a study session', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await createSessionViaAPI(accessToken);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.session.title).toBe('Test Study Session');
      expect(res.body.session.subject).toBe('Mathematics');
    });

    it('should reject session without title', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/sessions')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          subject: 'Math',
          scheduledFor: new Date(Date.now() + 3600000).toISOString(),
          durationMinutes: 60,
        });

      expect(res.status).toBe(400);
    });

    it('should reject session without subject', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/sessions')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          title: 'No Subject',
          scheduledFor: new Date(Date.now() + 3600000).toISOString(),
          durationMinutes: 60,
        });

      expect(res.status).toBe(400);
    });

    it('should reject invalid duration', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/sessions')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          title: 'Bad Duration',
          subject: 'Math',
          scheduledFor: new Date(Date.now() + 3600000).toISOString(),
          durationMinutes: 999,
        });

      expect(res.status).toBe(400);
    });

    it('should reject unauthenticated session creation', async () => {
      const res = await request(app)
        .post('/api/sessions')
        .send({
          title: 'No Auth',
          subject: 'Math',
          scheduledFor: new Date(Date.now() + 3600000).toISOString(),
          durationMinutes: 60,
        });

      expect(res.status).toBe(401);
    });
  });

  // ── List Sessions ──

  describe('GET /api/sessions', () => {
    it('should list sessions', async () => {
      const { accessToken } = await createAuthenticatedUser();
      await createSessionViaAPI(accessToken, { title: 'Session A' });
      await createSessionViaAPI(accessToken, { title: 'Session B' });

      const res = await request(app)
        .get('/api/sessions')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject unauthenticated list', async () => {
      const res = await request(app).get('/api/sessions');
      expect(res.status).toBe(401);
    });
  });

  // ── Get Session ──

  describe('GET /api/sessions/:id', () => {
    it('should return a session by ID', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createSessionViaAPI(accessToken);
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .get(`/api/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.session._id).toBe(sessionId);
    });

    it('should return 404 for non-existent session', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const fakeId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .get(`/api/sessions/${fakeId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Join Session ──

  describe('POST /api/sessions/:id/join', () => {
    it('should allow a user to join a public session', async () => {
      const { accessToken: creatorToken } = await createAuthenticatedUser();
      const { accessToken: joinerToken } = await createAuthenticatedUser();

      const createRes = await createSessionViaAPI(creatorToken);
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .post(`/api/sessions/${sessionId}/join`)
        .set('Authorization', `Bearer ${joinerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 for joining non-existent session', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const fakeId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .post(`/api/sessions/${fakeId}/join`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Leave Session ──

  describe('POST /api/sessions/:id/leave', () => {
    it('should allow a participant to leave', async () => {
      const { accessToken: creatorToken } = await createAuthenticatedUser();
      const { accessToken: joinerToken } = await createAuthenticatedUser();

      const createRes = await createSessionViaAPI(creatorToken);
      const sessionId = createRes.body.session._id;

      // Join first
      await request(app)
        .post(`/api/sessions/${sessionId}/join`)
        .set('Authorization', `Bearer ${joinerToken}`);

      const res = await request(app)
        .post(`/api/sessions/${sessionId}/leave`)
        .set('Authorization', `Bearer ${joinerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Delete Session ──

  describe('DELETE /api/sessions/:id', () => {
    it('should allow creator to delete session', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createSessionViaAPI(accessToken);
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .delete(`/api/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject non-creator deleting session', async () => {
      const { accessToken: creatorToken } = await createAuthenticatedUser();
      const { accessToken: otherToken } = await createAuthenticatedUser();

      const createRes = await createSessionViaAPI(creatorToken);
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .delete(`/api/sessions/${sessionId}`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(res.status).toBe(403);
    });
  });

  // ── Start Session ──

  describe('POST /api/sessions/:id/start', () => {
    it('should allow participant to start session at scheduled time', async () => {
      const { accessToken } = await createAuthenticatedUser();
      // Schedule in the past so startSession() doesn't reject
      const createRes = await createSessionViaAPI(accessToken, {
        scheduledFor: new Date(Date.now() - 60000).toISOString(),
      });
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .post(`/api/sessions/${sessionId}/start`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject starting a future session', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createSessionViaAPI(accessToken);
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .post(`/api/sessions/${sessionId}/start`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(400);
    });

    it('should reject non-participant starting session', async () => {
      const { accessToken: creatorToken } = await createAuthenticatedUser();
      const { accessToken: outsiderToken } = await createAuthenticatedUser();

      const createRes = await createSessionViaAPI(creatorToken, {
        scheduledFor: new Date(Date.now() - 60000).toISOString(),
      });
      const sessionId = createRes.body.session._id;

      const res = await request(app)
        .post(`/api/sessions/${sessionId}/start`)
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.status).toBe(403);
    });
  });

  // ── End Session ──

  describe('POST /api/sessions/:id/end', () => {
    it('should allow creator to end a started session', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createSessionViaAPI(accessToken, {
        scheduledFor: new Date(Date.now() - 60000).toISOString(),
      });
      const sessionId = createRes.body.session._id;

      // Start it first
      await request(app)
        .post(`/api/sessions/${sessionId}/start`)
        .set('Authorization', `Bearer ${accessToken}`);

      const res = await request(app)
        .post(`/api/sessions/${sessionId}/end`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Weekly Goal ──

  describe('POST /api/sessions/weekly-goal', () => {
    it('should set weekly study goal', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/sessions/weekly-goal')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ goalHours: 10 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject invalid goal hours', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/sessions/weekly-goal')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ goalHours: 999 });

      expect(res.status).toBe(400);
    });
  });

  // ── My Activity ──

  describe('GET /api/sessions/my-activity', () => {
    it('should return session activity', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get('/api/sessions/my-activity')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
