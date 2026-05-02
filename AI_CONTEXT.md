# AI_CONTEXT — StudyNest Invariants & Critical Knowledge

This file documents the non-obvious invariants, data contracts, and conventions that AI assistants must know to work on this codebase correctly. Start here before making any changes.

> For the full architecture reference see [CLAUDE.md](CLAUDE.md) and [CLAUDE-REFERENCE.md](CLAUDE-REFERENCE.md).

---

## Architecture (2026)

Two services, not three:

```
Browser ──► React SPA (Vite, port 5175)
                │  REST + Socket.IO
                ▼
         Express API (Node, port 3001)
                │
       ┌────────┼─────────┐
       ▼        ▼         ▼
   MongoDB   Gemini    Cloudinary
   (Atlas)    API       (media)
                │
            Upstash
             Redis
           (optional)
```

All AI calls go from the Node backend directly to the Google Gemini API via `@google/generative-ai`. There is no separate AI microservice.

AI models:
- Text / chat / analysis: `gemini-2.5-flash` (env `GEMINI_MODEL`)
- Image generation: `gemini-2.0-flash` (env `GEMINI_IMAGE_MODEL`)

---

## Critical Invariants — Never Break These

### 1. API Response Shape

Every backend response must follow this exact format:

```js
// Success
{ success: true, data: { ... }, message?: '...' }

// Error
{ success: false, error: { code: 'SOME_ERROR_CODE', message: 'Human readable' } }
```

Auth endpoints additionally include `token`, `refreshToken`, `user` at the top level alongside `data`.

### 2. localStorage Keys

Frontend stores session state under these exact keys — **never rename them**:

| Key | Value |
|-----|-------|
| `studynest_token` | JWT access token |
| `studynest_refresh_token` | JWT refresh token |
| `studynest_user` | Serialized User object (JSON) |
| `studynest_onboarding_token` | Scoped onboarding JWT |
| `studynest_theme` | Theme name |
| `studynest_language` | `'en'` or `'ar'` |

Changing any key breaks existing user sessions.

### 3. User Data Normalization

The backend `User` model and the frontend `User` TypeScript interface use different field names. The API service normalises backend responses before storing them. Key mappings:

| Backend field | Frontend field |
|---------------|----------------|
| `_id` | `id` |
| `profileImage` | `avatar` |
| `learningStyle` | `studyStyle` |
| `institution` | `university` |
| `stats.totalStudyHours` | `stats.studyHours` |

Always call the normalisation function when consuming raw backend User objects on the frontend. Never surface `_id` or raw backend fields directly in components.

### 4. Socket Event Names

All Socket.IO event names are defined in `shared/socketEvents.cjs` as `SOCKET_EVENTS`. Both backend and frontend import from this file.

```js
// ✅ Always use
const { SOCKET_EVENTS } = require('shared/socketEvents.cjs');   // backend
import { SOCKET_EVENTS } from '@shared/socketEvents.cjs';       // frontend

socket.emit(SOCKET_EVENTS.NEW_MESSAGE, payload);

// ❌ Never use raw strings
socket.emit('new_message', payload);
```

Adding a new event: add to `shared/socketEvents.cjs` first, then reference via `SOCKET_EVENTS.<KEY>`.

### 5. Socket Room Names

Rooms follow strict patterns. Never construct room names manually:

| Room | Pattern |
|------|---------|
| User personal | `user_{userId}` |
| Conversation | `conversation_{conversationId}` |
| Meeting | `meeting_{meetingId}` |
| Study session | `session_{sessionId}` |

### 6. Note Visibility

Notes have four visibility levels (not three):

| Value | Who can read |
|-------|-------------|
| `public` | All authenticated users |
| `partners` | Author's accepted partners |
| `only_me` | Author only |
| `specific` | Author + `allowedUserIds` list |

The old `private` value maps to `only_me`. The `accessible` query type returns public + partners notes visible to the requesting user. `canAccessNote(userId, note)` in `backend/helpers/accessControl.js` enforces these rules.

### 7. Images — Cloudinary Only

The `User` model validator rejects any `profileImage` value that:
- Starts with `data:` (base64 data URI)
- Is longer than 10,000 characters

Always upload to Cloudinary first → store the `secure_url`. Store `profileImagePublicId` alongside for future deletion.

```js
// ✅ Correct
{ profileImage: 'https://res.cloudinary.com/...', profileImagePublicId: 'studynest/avatars/...' }

// ❌ Will throw validation error
{ profileImage: 'data:image/jpeg;base64,/9j/...' }
```

### 8. Soft Deletes

`User`, `Note`, and `Session` are **never hard-deleted**.

```js
// ✅ Correct
user.isDeleted = true;
user.deletedAt = new Date();
await user.save();

// ❌ Never do this
await User.findByIdAndDelete(userId);
```

Partial unique indexes on `email` and `username` use `partialFilterExpression: { isDeleted: false }` — this means soft-deleted users' emails/usernames can be reused by new registrations. Queries must include `isDeleted: { $ne: true }` to exclude ghosts.

### 9. Auth Middleware Levels

Two composed middleware stacks are used throughout routes:

```js
const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];
const readAuth = [authenticate, requireOnboarded];
```

- `fullAuth` — all mutations (POST/PUT/PATCH/DELETE)
- `readAuth` — reads
- No middleware — public endpoints only (landing previews, auth initiation)

`authenticate` validates JWT **and** checks that the `LoginSession` referenced in the token's `sessionId` claim is still active. Removing it silently breaks the security audit trail.

`onboardingAuth` is a different middleware that validates the scoped onboarding JWT and populates `req.pendingRegistration` — it must not be replaced with `authenticate` on onboarding routes.

### 10. Direct Conversation Deduplication

Direct (1:1) conversations have a `directKey` field: `"smallerId:largerId"` (ObjectIds sorted lexicographically). Creation uses an atomic upsert:

```js
Conversation.findOrCreateDirectConversation(userId1, userId2)
```

Never create direct conversations via a plain `new Conversation()` — this causes duplicate DM threads under concurrent requests.

### 11. Cache Invalidation

After any mutation that changes user, note, or session data, call:

```js
await cacheManager.invalidateUser(userId);
```

This increments the Redis version counter that all versioned list caches include in their keys, instantly invalidating stale lists without needing to enumerate individual keys. Skipping this causes stale data to be served for up to 30 minutes.

### 12. Meeting Host Succession Order

When the host leaves or disconnects permanently:

1. First co-host (earliest `joinedAt`)
2. First participant (earliest `joinedAt`)
3. First viewer (earliest `joinedAt`)
4. If nobody remains → meeting ends

Implemented in `backend/services/meetingStateService.js` and `backend/sockets/socketHandlers.js`.

### 13. Heartbeat Timing (Meetings)

Constants in `shared/meetingContracts.cjs`:

| Constant | Value |
|----------|-------|
| `HEARTBEAT_INTERVAL_MS` | 15,000 ms |
| `HEARTBEAT_TIMEOUT_MS` | 45,000 ms |
| `HEARTBEAT_SWEEP_MS` | 60,000 ms |
| `DISCONNECT_GRACE_MS` | 30,000 ms |

Do not hardcode these values. Import from `meetingContracts.cjs`.

---

## Data Model Quick Reference

```
User (central entity)
├── Notes               (author)              one-to-many
├── Sessions            (creator)             one-to-many
├── Meetings            (hostId)              one-to-many
├── Messages            (sender)              one-to-many  [text/image/file/voice/system]
├── Comments            (author)              one-to-many
├── Notifications       (recipient/sender)    one-to-many
├── AIConversations     (user)                one-to-many
├── WeeklyActivity      (user)                one-to-many
├── LoginSessions       (userId)              one-to-many
├── PushTokens          (userId)              one-to-many
├── Reports             (reporter/targetUser) one-to-many
├── PartnerRequests     (sender/receiver)     many-to-many via junction
├── Conversations       (participants array)  many-to-many
├── Bookmarks           (user)                many-to-many via junction
├── VerificationTokens  (userId, TTL 10min)   one-to-many
└── PendingRegistrations (email, TTL 24h)     transient

Note → Comments          (note field)         one-to-many
Note → NoteLikes         (note field)         one-to-many
Note → NoteViews         (note field)         one-to-many
Conversation → Messages  (conversation field) one-to-many
Conversation → Room      (conversation field) one-to-one (optional)
```

---

## Onboarding Flow (Registration)

```
POST /api/onboarding/initiate
  └─ Creates PendingRegistration (TTL 24h)
  └─ Returns onboardingToken (scope: 'onboarding', 24h)

PATCH /api/onboarding/step/1   ← onboardingAuth required
PATCH /api/onboarding/step/2
PATCH /api/onboarding/step/3
  └─ Each saves draft fields to PendingRegistration.draft

POST /api/onboarding/complete   ← onboardingAuth required
  └─ Creates User from draft
  └─ Deletes PendingRegistration
  └─ Returns full JWT + refreshToken
```

Google OAuth new-user path: `POST /api/auth/google` → returns onboarding token if new → same step flow → `POST /api/onboarding/complete`.

---

## Streak Logic

```
DAILY_GOAL_MINUTES = 30
MAX_MINUTES_PER_TICK = 60
MAX_DAILY_MINUTES = 480

On each tick (POST /api/users/streak/tick):
  checkMissedDay:
    if streakExpiresAt < now → reset: currentStreak = 0
    if currentWindowStartAt > 24h ago → drop stale cycle minutes

  if no active window → open fresh 24h qualification window
  currentCycleMinutes += minutes (capped at 60/tick)
  
  if currentCycleMinutes >= 30 (non-continuous within 24h window):
    currentStreak++
    streakExpiresAt = now + 24h (protected — no double-increment)
    if currentStreak in [3, 5, 10, 25, 50, 100]:
      fire streak_milestone notification
```

Streak tick fires from `useRealisticTimeTracker` on **all authenticated pages** while tab is in foreground. The Axios interceptor allows streak tick requests to trigger JWT token refresh (prevents silent failures after 15-min access token expiry) but never triggers forced logout.

---

## AI Integration

### Node Backend → Gemini

```js
// Text
const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL });
const result = await model.generateContent(prompt);

// Image
const model = genAI.getGenerativeModel({ model: process.env.GEMINI_IMAGE_MODEL });
```

### AI Endpoints

| Endpoint | What it does |
|----------|-------------|
| `POST /api/ai/chat` | Gemini chat with conversation history + user context |
| `POST /api/ai/generate-title` | Suggest a note/session title |
| `POST /api/ai/study-plan` | Generate a personalized study plan |
| `POST /api/ai/analyze-file` | Analyze uploaded file with Gemini |
| `POST /api/ai/calculate-match` | AI compatibility score between two users |
| `POST /api/ai/voice-to-text` | Transcribe audio |
| `GET /api/ai/debug-status` | Check Gemini config (no auth) |

AI conversation history is persisted in the `AIConversation` model (linked to `user` + `conversationId`).

---

## Error Code Patterns

Backend error codes follow `RESOURCE_ACTION_ERROR` pattern:

| Code | Meaning |
|------|---------|
| `USER_NOT_FOUND` | User lookup failed |
| `TOKEN_EXPIRED` | JWT past expiry |
| `SESSION_TERMINATED` | LoginSession was terminated |
| `ACCOUNT_INACTIVE` | Account suspended or banned |
| `ROUTE_NOT_FOUND` | 404 — no matching route |
| `INVALID_CREDENTIALS` | Wrong password |
| `EMAIL_ALREADY_EXISTS` | Duplicate email on registration |
| `USERNAME_TAKEN` | Duplicate username |
| `GOOGLE_ACCOUNT` | Google-only account; password login blocked, user should sign in with Google or set password via Forgot Password |
| `CORS blocked` | Request from unlisted origin |

Frontend 401 with `TOKEN_EXPIRED` → auto-refresh. 401/403 with `SESSION_TERMINATED` or `ACCOUNT_INACTIVE` → `auth:forced-logout` DOM event → full logout.

---

## Anti-Patterns to Avoid

| Anti-pattern | Why it breaks | Correct approach |
|-------------|--------------|-----------------|
| `socket.emit('new_message', ...)` | Typo-prone, unrefactorable | `SOCKET_EVENTS.NEW_MESSAGE` |
| `profileImage: 'data:image/...'` | Model validator throws 500 | Upload to Cloudinary first |
| `User.findByIdAndDelete(id)` | Breaks unique-index reuse + partner/note refs | Set `isDeleted: true` |
| `new Conversation({ type: 'direct', ... })` | Race condition → duplicate DMs | `findOrCreateDirectConversation()` |
| Skip `cacheManager.invalidateUser()` | Stale data served for up to 30 min | Always invalidate after mutations |
| `authenticate` on onboarding routes | Wrong middleware, wrong token type | `onboardingAuth` |
| Fetching in component body | Bypasses cache, causes re-fetch storms | Wrap in `useQuery` |
| Hardcoded hex/rgb colours | Breaks themed views | `var(--text-primary)` or `text-theme-primary` |
| Raw spinner `<div class="spinner">` | Inconsistent UX | Use skeletons from `Skeletons.tsx` |
| `import { SOCKET_EVENTS } from 'shared/socketEvents.cjs'` wrong path | Module not found | Use `@shared/socketEvents.cjs` on frontend |

---

## Testing Checklist

Before committing:

- [ ] API responses follow `{ success, data|error }` shape
- [ ] User data normalised on frontend (no `_id`, uses `id`)
- [ ] Socket events use `SOCKET_EVENTS.<KEY>` not raw strings
- [ ] Auth middleware level correct (`fullAuth` / `readAuth` / `onboardingAuth`)
- [ ] Cache invalidated after mutations
- [ ] No base64 images stored in DB
- [ ] Soft-delete instead of hard-delete for User/Note/Session
- [ ] TypeScript types used (no `any` without justification)
- [ ] Loading state uses skeleton, not spinner
- [ ] Colours via CSS variables, not hardcoded values
- [ ] Security notifications (`login_recorded`, `security_new_device_login`, `security_alert`) fire via `ALWAYS_SEND` (bypass both `inApp` toggle and per-category prefs)
- [ ] Browser Notification API fires for security events always, others only when tab hidden
- [ ] Google-only accounts blocked from password login with `GOOGLE_ACCOUNT` error code
- [ ] `cd backend && npm test` passes
- [ ] `npm run lint` + `cd backend && npm run lint` passes

---

## Key Files Quick Reference

| Purpose | File |
|---------|------|
| All socket event names | `shared/socketEvents.cjs` |
| Meeting contracts + timings | `shared/meetingContracts.cjs` |
| Auth middleware | `backend/middleware/auth.js` |
| Cache middleware + invalidation | `backend/middleware/cache.js` |
| Socket main dispatcher | `backend/sockets/socketHandlers.js` |
| Meeting state (memory + Redis) | `backend/services/meetingStateService.js` |
| Streak logic | `backend/services/streakService.js` |
| Notification creation | `backend/services/notificationService.js` |
| Access control helpers | `backend/helpers/accessControl.js` |
| User model | `backend/models/User.js` |
| App entry (middleware + routes) | `backend/app.js` |
| Server entry (DB + sockets) | `backend/server.js` |
| React app root + all routes | `src/App.tsx` |
| Axios client + interceptors | `src/services/api/client.ts` |
| Auth context + state | `src/contexts/AuthProvider.tsx` |
| Socket init + invalidation | `src/hooks/useSocket.ts`, `src/hooks/useSocketInvalidation.ts` |
| WebRTC management | `src/hooks/useWebRTC.ts` |
| Study time tracker | `src/hooks/useRealisticTimeTracker.ts` |
| All skeleton components | `src/components/common/Skeletons.tsx` |
| TypeScript interfaces | `src/types/` |
