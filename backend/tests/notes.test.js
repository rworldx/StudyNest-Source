const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup');
const app = require('./app');
const { createAuthenticatedUser } = require('./helpers');

beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });
afterEach(async () => { await clearTestDB(); });

/** Helper: create a note via the API */
async function createNoteViaAPI(token, overrides = {}) {
  const defaults = {
    title: 'Test Note',
    content: 'This is test content for a note.',
    subject: 'Mathematics',
    visibility: 'public',
    tags: ['test'],
  };
  const res = await request(app)
    .post('/api/notes')
    .set('Authorization', `Bearer ${token}`)
    .send({ ...defaults, ...overrides });
  return res;
}

describe('Notes API', () => {
  // ── Create Note ──

  describe('POST /api/notes', () => {
    it('should create a note', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await createNoteViaAPI(accessToken);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.note.title).toBe('Test Note');
      expect(res.body.note.subject).toBe('Mathematics');
    });

    it('should reject note without title', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ content: 'No title', subject: 'Math' });

      expect(res.status).toBe(400);
    });

    it('should reject note without content', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ title: 'No content', subject: 'Math' });

      expect(res.status).toBe(400);
    });

    it('should reject note without subject', async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ title: 'No subject', content: 'Some content' });

      expect(res.status).toBe(400);
    });

    it('should reject unauthenticated note creation', async () => {
      const res = await request(app)
        .post('/api/notes')
        .send({ title: 'Test', content: 'Content', subject: 'Math' });

      expect(res.status).toBe(401);
    });
  });

  // ── Get Note ──

  describe('GET /api/notes/:id', () => {
    it('should return a public note', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(accessToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .get(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.note._id).toBe(noteId);
    });

    it('should return 404 for non-existent note', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const fakeId = '507f1f77bcf86cd799439011';

      const res = await request(app)
        .get(`/api/notes/${fakeId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Update Note ──

  describe('PUT /api/notes/:id', () => {
    it('should update own note', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(accessToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .put(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ title: 'Updated Title' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject update of another user\'s note', async () => {
      const { accessToken: ownerToken } = await createAuthenticatedUser();
      const { accessToken: otherToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(ownerToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .put(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ title: 'Hijacked' });

      expect(res.status).toBe(403);
    });
  });

  // ── Delete Note ──

  describe('DELETE /api/notes/:id', () => {
    it('should delete own note', async () => {
      const { accessToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(accessToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .delete(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject delete of another user\'s note', async () => {
      const { accessToken: ownerToken } = await createAuthenticatedUser();
      const { accessToken: otherToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(ownerToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .delete(`/api/notes/${noteId}`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(res.status).toBe(403);
    });
  });

  // ── Like Note ──

  describe('POST /api/notes/:id/like', () => {
    it('should toggle like on a note', async () => {
      const { accessToken: ownerToken } = await createAuthenticatedUser();
      const { accessToken: likerToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(ownerToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .post(`/api/notes/${noteId}/like`)
        .set('Authorization', `Bearer ${likerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Feed ──

  describe('GET /api/notes/feed', () => {
    it('should return note feed', async () => {
      const { accessToken } = await createAuthenticatedUser();
      await createNoteViaAPI(accessToken, { title: 'Note 1' });
      await createNoteViaAPI(accessToken, { title: 'Note 2' });

      const res = await request(app)
        .get('/api/notes/feed')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ── Bookmark ──

  describe('POST /api/notes/:id/save', () => {
    it('should bookmark a note', async () => {
      const { accessToken: ownerToken } = await createAuthenticatedUser();
      const { accessToken: saverToken } = await createAuthenticatedUser();
      const createRes = await createNoteViaAPI(ownerToken);
      const noteId = createRes.body.note._id;

      const res = await request(app)
        .post(`/api/notes/${noteId}/save`)
        .set('Authorization', `Bearer ${saverToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
