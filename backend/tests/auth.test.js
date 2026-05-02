const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup');
const app = require('./app');
const { createUser, createAuthenticatedUser } = require('./helpers');


beforeAll(async () => { await connectTestDB(); });
afterAll(async () => { await disconnectTestDB(); });
afterEach(async () => { await clearTestDB(); });

describe('Auth API', () => {
  // ── Signup ──

  describe('POST /api/auth/signup', () => {
    it('should create a pending registration and return onboarding token', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ email: 'new@example.com', password: 'ValidPass123!' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.onboardingToken).toBeDefined();
      expect(res.body.data.needsOnboarding).toBe(true);
    });

    it('should reject duplicate email', async () => {
      await createUser({ email: 'taken@example.com' });

      const res = await request(app)
        .post('/api/auth/signup')
        .send({ email: 'taken@example.com', password: 'ValidPass123!' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('USER_EXISTS');
    });

    it('should reject invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ email: 'not-an-email', password: 'ValidPass123!' });

      expect(res.status).toBe(400);
    });

    it('should reject short password', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ email: 'short@example.com', password: '123' });

      expect(res.status).toBe(400);
    });
  });

  // ── Login ──

  describe('POST /api/auth/login', () => {
    it('should login with email and return tokens', async () => {
      const { password } = await createUser({ email: 'login@example.com' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ usernameOrEmail: 'login@example.com', password });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.refreshToken).toBeDefined();
      expect(res.body.user.email).toBe('login@example.com');
    });

    it('should login with username', async () => {
      const { password } = await createUser({ username: 'loginuser' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ usernameOrEmail: 'loginuser', password });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
    });

    it('should reject wrong password', async () => {
      await createUser({ email: 'wrong@example.com' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ usernameOrEmail: 'wrong@example.com', password: 'WrongPassword123!' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject non-existent user', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ usernameOrEmail: 'nobody@example.com', password: 'Whatever123!' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject banned user', async () => {
      const { password } = await createUser({
        email: 'banned@example.com',
        status: 'banned',
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ usernameOrEmail: 'banned@example.com', password });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('USER_BANNED');
    });

    it('should reject missing credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(res.status).toBe(400);
    });
  });

  // ── Refresh Token ──

  describe('POST /api/auth/refresh', () => {
    it('should issue new access token with valid refresh token', async () => {
      const { refreshToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
    });

    it('should reject missing refresh token', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_REFRESH_TOKEN');
    });
  });

  // ── Get Me ──

  describe('GET /api/auth/me', () => {
    it('should return user profile when authenticated', async () => {
      const { user, accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(user.email);
    });

    it('should reject unauthenticated request', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
    });

    it('should reject invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token');

      expect(res.status).toBe(401);
    });
  });

  // ── Check Username ──

  describe('POST /api/auth/check-username', () => {
    it('should return available for unused username', async () => {
      const res = await request(app)
        .post('/api/auth/check-username')
        .send({ username: 'available_user' });

      expect(res.status).toBe(200);
      expect(res.body.available).toBe(true);
    });

    it('should return unavailable for taken username', async () => {
      await createUser({ username: 'taken_user' });

      const res = await request(app)
        .post('/api/auth/check-username')
        .send({ username: 'taken_user' });

      expect(res.status).toBe(200);
      expect(res.body.available).toBe(false);
    });
  });

  // ── Logout ──

  describe('POST /api/auth/logout', () => {
    it('should accept logout with refresh token', async () => {
      const { refreshToken } = await createAuthenticatedUser();

      const res = await request(app)
        .post('/api/auth/logout')
        .send({ refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
