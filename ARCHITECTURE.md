# StudyNest Architecture

System architecture, data flows, and design decisions (April 2026).

---

## System Overview

Two deployed services:

```
┌─────────────────────────────────────────────────┐
│                   Client                         │
│  Browser (React SPA + Service Worker)            │
└────────────────────┬────────────────────────────┘
                     │  HTTPS + WSS
                     ▼
┌─────────────────────────────────────────────────┐
│              Express API (Node ≥ 20)             │
│  • REST endpoints  (/api/v1/*)                   │
│  • Socket.IO server (WebRTC signaling + chat)    │
│  • JWT auth middleware                           │
│  • Multi-layer cache middleware                  │
└──────┬────────────────┬──────────────────────────┘
       │                │
       ▼                ▼
  MongoDB Atlas     Google Gemini API
  (primary DB)      (AI features)
       │
       ├──► Upstash Redis (cache, meeting state, scheduler lock)
       └──► Cloudinary (all media storage)
```

**No separate AI microservice.** All AI calls are made from the Node backend directly to Google Gemini via `@google/generative-ai`.

---

## Frontend Architecture

### Provider Tree

```
AdaptivePerformanceProvider
  ThemeProvider                    ← 6 themes, CSS variables
    LanguageProvider               ← en/ar i18n
      ToastProvider
        AuthProvider               ← JWT auth, persisted to localStorage
          ChatHistoryProvider      ← AI conversation history
            SocketConnection       ← useSocket + useSocketInvalidation
              NavigationProvider
                PerformanceProvider
                  StudyTimeTracker ← streak ticks every 5 min
                  ToastContainer
                  VerificationBanner
                  <Routes>
```

### Routing

| Path | Component | Auth |
|------|-----------|------|
| `/` | `Landing` | Public |
| `/login` | `Login` | Public |
| `/signup` | `Signup` | Public |
| `/forgot-password` | `ForgotPassword` | Public |
| `/onboarding` | `Onboarding` | onboarding token |
| `/study-partner-matching` … `/resources` | SEO pages | Public |
| `/dashboard` | `Dashboard` (tab shell) | Protected |
| `/profile/:userId`, `/@:userId` | `UserProfile` | Protected |
| `/sessions/:sessionId/room` | `SessionMeetingBridge` | Protected |
| `/sessions/:sessionId` | `SessionLanding` | Public |
| `/notes/:noteId` | `NoteLanding` | Public |
| `/meeting/:meetingId` | `Room → MeetingRoom` | Protected |
| `/s/:id`, `/n/:id` | Short-link redirects | Public |

`<Protect>` HOC: no user → `/login`; `isOnboarded === false` → `/onboarding`.

### State Management

```
Server state  ─► TanStack Query v5      (cache + mutations, invalidated by socket events)
Client state  ─► React Context          (Auth, Theme, Language, Navigation)
Real-time     ─► Socket.IO events       ─► useSocketInvalidation ─► Query invalidation
Form state    ─► React Hook Form + Zod  (local component state)
```

All server data flows through TanStack Query. Socket events never mutate state directly — they trigger query invalidations.

---

## Backend Architecture

### Middleware Pipeline

```
Request
  │
  ├─ CORS (allowlist: studynest.dev, localhost:5173/5175/3000)
  ├─ Helmet (CSP for Google Auth + Cloudinary)
  ├─ express-rate-limit (1000 req/15 min prod, 10000 dev)
  ├─ express.json() + urlencoded() + cookie-parser
  ├─ express-mongo-sanitize (NoSQL injection)
  ├─ xss (body string sanitization)
  ├─ hpp (HTTP parameter pollution)
  ├─ compression
  ├─ requestLogger (Winston)
  ├─ performance.track
  │
  ├─ /api/v1/* ─► Route handlers
  │                 ├─ authenticate / readAuth / fullAuth / onboardingAuth
  │                 └─ Controller function
  │
  ├─ * ─► 404 handler
  └─ errorHandler (Winston error log + JSON response)
```

### Route → Controller Map

| Prefix | Router | Auth level |
|--------|--------|-----------|
| `/auth` | `routes/auth.js` | Mixed |
| `/users` | `routes/users.js` | `authenticate` |
| `/partners` | `routes/partners.js` | `fullAuth` / `readAuth` |
| `/sessions` | `routes/sessions.js` | `fullAuth` / `readAuth` / public |
| `/conversations` | `routes/messages.js` | `fullAuth` / `readAuth` |
| `/notes` | `routes/notes.js` | `fullAuth` / `readAuth` / public |
| `/comments` | `routes/comments.js` | `fullAuth` |
| `/ai` | `routes/ai.js` | `authenticate` |
| `/notifications` | `routes/notifications.js` | `authenticate` |
| `/meetings` | `routes/meetings.js` | `authenticate` |
| `/phone` | `routes/phoneRoutes.js` | `authenticate` |
| `/push-tokens` | `routes/pushTokens.js` | `authenticate` |
| `/onboarding` | `routes/onboarding.js` | `onboardingAuth` |

Mounted at both `/api/v1/<prefix>` and `/api/<prefix>` for backward compatibility.

### Auth Middleware Levels

```js
fullAuth = [authenticate, requireOnboarded, requireEmailVerified]  // mutations
readAuth = [authenticate, requireOnboarded]                         // reads
// No middleware                                                      // public
// onboardingAuth                                                     // onboarding-scoped JWT
```

`authenticate` validates JWT + checks `LoginSession` is still active in DB.

---

## Database Schema

### Entity Relationships

```
User ──────────────────────────────────────────────┐
 │ creates                                          │
 ├──► Note         [author]                         │
 │     ├──► Comment [author]                        │
 │     ├──► NoteLike [user]                         │
 │     ├──► NoteView [viewer]                       │
 │     └──► Bookmark [user]          ◄──────────────┤
 │                                                  │
 ├──► Session      [creator]                        │
 │     └── participants: [{ user, joinedAt, ... }]  │
 │                                                  │
 ├──► Meeting      [hostId]                         │
 │     └── participants: [{ userId, role, ... }]    │
 │                                                  │
 ├──► Conversation [participants[]]  ◄──────────────┤
 │     └──► Message [sender]                        │
 │                                                  │
 ├──► PartnerRequest [sender / receiver] ◄──────────┤
 ├──► AIConversation [user]                         │
 ├──► WeeklyActivity [user]                         │
 ├──► LoginSession   [userId]                       │
 ├──► PushToken      [userId]                       │
 ├──► Notification   [recipient / sender] ◄─────────┤
 ├──► Report         [reporter / targetUser] ◄──────┘
 ├──► PendingRegistration [email] (TTL 24h)
 ├──► VerificationToken   [userId] (TTL 10min)
 └──► Room [conversation, createdBy, participants[]]
```

### Key Model Fields

**User** — `email`, `username`, `password` (hidden), `profileImage` (Cloudinary URL), `subjects[]`, `level`, `learningStyle`, `availableTimes[]`, `location`, `stats` (streak, hours, sessions), `preferences` (darkMode, notifications, privacy, focusMode, messaging), `isOnboarded`, `isEmailVerified`, `isPhoneVerified`, `twoFactorEnabled`, `twoFactorMethod`, `trustedDevices[]` (hidden), `refreshTokens[]` (hidden, max 5), `isDeleted`/`deletedAt`

**Note** — `title`, `content`, `author`, `subject`, `tags[]`, `visibility` (`public`/`partners`/`only_me`/`specific`), `allowedUserIds[]`, `attachments[]`, `likeCount`, `viewCount`, `isDeleted`

**Session** — `title`, `subject`, `creator`, `type` (`public`/`partners`/`specific`), `scheduledFor`, `durationMinutes`, `participants[]`, `roomId`, `isActive`, `isCompleted`, `isCancelled`

**Meeting** — `roomId` (unique), `hostId`, `type` (`instant`/`session`), `participants[]` (embedded with role + mediaState), `settings`, `status`, `conversationId` (links to chat), `recording`

**Message** — `conversation`, `sender`, `content`, `type` (`text`/`image`/`file`/`voice`/`system`), `subtype` (`invite`), `meta` (kind/entityId/title for invites; durationMs/mime for voice), `fileUrl`, `fileSize`, `replyTo`, `readBy[]`

**Conversation** — `participants[]`, `type` (`direct`/`group`), `directKey` (sparse unique, prevents duplicate DMs), `userSettings[]` (archive/pin/mute/category per user)

---

## Authentication Flow

### Standard Login

```
POST /api/auth/login
  │
  ├─ Check loginAttempts / lockUntil
  ├─ Find user by email or username
  ├─ bcrypt.compare(password, hash)
  │
  ├─ if twoFactorEnabled:
  │     return { requires2FA: true, twoFactorMethod, userId }
  │     ↓ frontend redirects to TwoFactorLogin
  │     POST /api/auth/2fa/login/verify → completes login
  │
  ├─ Create LoginSession (device UA, geo-IP) via setImmediate() background
  ├─ Push login_recorded notification (ALWAYS_SEND — bypasses both inApp toggle and per-category prefs)
  ├─ If new device → push security_new_device_login notification + email (ALWAYS_SEND)
  ├─ Frontend: socket connect → useSocketInvalidation refetches queries + NotificationsDropdown refetches preview (catches race condition)
  ├─ generateAccessToken(userId, sessionId)  →  15 min JWT
  ├─ generateRefreshToken(userId, sessionId) →  7 day JWT
  └─ user.addRefreshToken(token)             →  max 5 stored
```

### Token Refresh

```
POST /api/auth/refresh
  ├─ Verify refresh JWT
  ├─ Check token exists in user.refreshTokens[]
  └─ Issue new access token
```

### Onboarding (New Registration)

```
POST /api/onboarding/initiate
  └─ PendingRegistration created (TTL 24h)
  └─ Returns onboardingToken (scope:'onboarding')
        │
        ▼ (onboardingAuth on all step routes)
PATCH /api/onboarding/step/1  (username, birthdate)
PATCH /api/onboarding/step/2  (subjects, style, level)
PATCH /api/onboarding/step/3  (nickname, bio, avatar, ...)
        │
        ▼
POST /api/onboarding/complete
  └─ Create User from PendingRegistration.draft
  └─ Delete PendingRegistration
  └─ Issue full JWT + refreshToken
```

### Google OAuth

```
Frontend: Google Sign-In → ID token
POST /api/auth/google { credential: idToken }
  ├─ Verify with google-auth-library
  ├─ Existing user → issue JWT
  └─ New user → return onboardingToken → same wizard flow
```

---

## Real-Time Architecture

### Socket.IO Setup

```
server.js: io = new Server(httpServer, { cors: { origin: true } })
  │
  ├─ io.use(socketAuth)        ← JWT verification, populates socket.user
  └─ setupSocketHandlers(io)   ← delegates to sub-handlers
       ├─ chatHandlers          (join/leave/send/read/typing)
       ├─ presenceHandlers      (online/offline, partner status)
       ├─ sessionHandlers       (join/leave session rooms)
       └─ meeting handlers      (meeting lifecycle, WebRTC signaling)
```

### Presence Flow

```
socket.connect (with JWT)
  ├─ Authenticate → socket.user populated
  ├─ Join room: user_{userId}
  ├─ DB: User.isOnline = true
  └─ Emit PARTNER_STATUS_CHANGE (online) to partners' user_{id} rooms

socket.disconnect
  ├─ DB: User.isOnline = false, User.lastSeen = now
  └─ Emit PARTNER_STATUS_CHANGE (offline) to partners
```

### WebRTC Signaling Flow

```
Peer A joins meeting (join_meeting)
  └─ Server sends MEETING_STATE { shouldOffer: false }  ← joiner never offers

Peer B (already in meeting) receives PARTICIPANT_JOINED { shouldOffer: true }
  └─ B creates RTCPeerConnection + local tracks
  └─ B creates SDP offer
  └─ B emits MEETING_WEBRTC_OFFER to server
  └─ Server relays to A

A receives offer
  └─ A sets remote description
  └─ A creates SDP answer
  └─ A emits MEETING_WEBRTC_ANSWER
  └─ Server relays to B

ICE candidates exchanged bidirectionally via MEETING_WEBRTC_ICE_CANDIDATE

Media flows P2P (STUN/TURN negotiated by browsers)
```

Topology: **full mesh** — every participant connects directly to every other.

### Meeting State Machine

```
Status: scheduled → active → ended | cancelled

active state tracked in:
  1. Meeting model (MongoDB) — authoritative
  2. meetingStateService Map (in-memory) — fast reads
  3. Upstash Redis (TTL 4h) — survives restart

On server restart: restoreFromRedis() called in server.js
```

---

## Caching Architecture

```
API Request
  │
  ├─ Cache middleware checks Redis
  │     HIT  →  return cached JSON (30 min default)
  │     MISS  ↓
  ├─ Controller queries MongoDB
  ├─ Store in Redis (TTL varies by resource)
  └─ Return response

Cache invalidation:
  cacheManager.invalidateUser(userId)
    └─ Increments version counter in Redis
    └─ All versioned list keys embed version → instantly stale
    └─ No key enumeration needed
```

### Cache TTLs

| Resource | TTL |
|----------|-----|
| User profile | 30 min |
| User stats | 10 min |
| User search | 5 min |
| Partner list | 10 min |
| Partner discovery | 5 min |
| Notes list | 5 min |
| Single note | 30 min |
| Session list | 5 min |
| Meeting room state | 4 h (Redis only) |

---

## Notification Flow

```
Any server action (partner request, session start, note liked, …)
  │
  └─ notificationService.notify(io, opts)
       ├─ Check user's notificationSettings — skip if disabled
       ├─ Check uniqueKey — skip if duplicate
       ├─ Create Notification document in MongoDB
       ├─ Emit NOTIFICATION_NEW to user_{recipient} socket room
       └─ Emit NOTIFICATION_UNREAD_COUNT with new count
```

### Scheduled Notifications (cron every 1 min)

```
notificationScheduler.js
  ├─ Acquire Redis distributed lock (90s TTL) — single instance runs
  ├─ Find sessions starting in next 65 min
  ├─ Fire reminders: T-60, T-30, T-15, T-0
  └─ Run checkMissedDay() for streak expiry
```

---

## File Upload Flow

```
Client selects file
  │
  POST /api/.../upload (multipart/form-data)
  │
  ├─ multer({ storage: memoryStorage() })  ← buffers in req.file.buffer
  ├─ Validate: file type + size limit
  ├─ cloudinary.uploader.upload_stream(buffer)
  │     └─ Returns { secure_url, public_id }
  ├─ Store URL + public_id in MongoDB
  └─ Return { url, publicId } to client

Size limits:
  Avatar:           5 MB  (JPEG/PNG/GIF/WebP)
  Note attachment: 100 MB  (any type)
  Chat media:       15 MB

Transformations (avatar only):
  { width: 400, height: 400, crop: 'fill', quality: 'auto' }
```

---

## Streak System Flow

```
useRealisticTimeTracker (frontend)
  ├─ Active only on: /dashboard, /sessions, /meeting
  ├─ Active only when: tab is foreground (page visible)
  ├─ Fires at most every 5 minutes
  ├─ Caps tick at 5 min; flushes on visibility change / unmount
  └─ POST /api/users/streak/tick { minutes, tz, source }

streakService.addStudyMinutes (backend)
  ├─ checkMissedDay: if streakExpiresAt < now → reset streak to 0
  ├─ if currentWindowStartAt > 24h ago → drop stale cycle, open fresh window
  ├─ currentCycleMinutes += minutes (cap 60/tick)
  ├─ if currentCycleMinutes >= 30 (within 24h window, non-continuous ok):
  │     currentStreak++
  │     streakExpiresAt = now + 24h (protected window)
  │     if milestone [3,5,10,25,50,100] → notify
  └─ Update WeeklyActivity for today's day slot
```

---

## Deployment

### Production Services

| Service | Platform | Config |
|---------|----------|--------|
| Frontend | Vercel | All routes → `/`; env `VITE_API_BASE_URL` |
| Backend | Render.com | `backend/` root; port 10000; `node start.js` |
| Database | MongoDB Atlas | DB: `studynest_production` |
| Cache | Upstash Redis | REST API via `@upstash/redis` |
| Media | Cloudinary | Auto-optimized delivery |
| Email | Gmail SMTP | App password, pooled connections |

### Health Endpoints

```
GET /health/startup   →  200 immediately if Express is up
GET /health/ready     →  200 if MongoDB + Redis healthy; 503 otherwise
```

---

## Performance Optimizations

### Frontend
- `React.lazy()` code splitting on all route components
- Virtualized lists (`react-window`) for notes/participants
- Web Workers for heavy data/media processing
- TanStack Query deduplication + background refetch
- `useSocketInvalidation` — no polling, event-driven cache updates
- Framer Motion `AnimatePresence` — GPU-composited transitions

### Backend
- Connection pooling (Mongoose)
- Redis multi-layer cache
- Versioned cache invalidation (no key enumeration)
- `compression` middleware for all responses
- Distributed lock for scheduled jobs (one runner across instances)
- `express-async-handler` prevents unhandled promise rejections

### Database
- Text index on User `{username, nickname, bio, institution}`
- Partial unique indexes (email/username, active users only)
- Compound unique index on Conversation `directKey`
- Compound unique index on PartnerRequest `{sender, receiver}`
- TTL indexes: `VerificationToken.expiresAt` (10 min), `PendingRegistration.expiresAt` (24h), `LoginSession.expiresAt`

---

## Security Layers

| Layer | Implementation |
|-------|---------------|
| Transport | HTTPS everywhere; WSS for sockets |
| Headers | Helmet (CSP, HSTS, X-Frame-Options) |
| CORS | Allowlist: `studynest.dev`, `localhost:5173/5175/3000` |
| Rate limiting | 1000 req/15 min (prod); stricter on auth routes |
| Auth | JWT (15 min) + refresh rotation; bcrypt 10 rounds |
| Input | `express-mongo-sanitize` + `xss` + `hpp` + Zod (frontend) |
| Soft deletes | User/Note/Session never hard-deleted |
| Sensitive fields | `select: false` on password, refreshTokens, twoFactorSecret, trustedDevices, blockedUsers |
| Image validation | Base64 rejected at model level; Cloudinary URLs only |
| OTP | bcrypt-hashed, 10-min TTL, retry limit |
| 2FA | email OTP / TOTP / SMS; trusted device bypass |
| Lockout | `loginAttempts` + `lockUntil` after N failures |
| Audit trail | `LoginSession` per login with device/UA/geo/IP |

---

## UML Diagrams

### 1. Use Case Diagram

```
                           ┌─────────────────────────────────────┐
                           │           StudyNest System           │
                           │                                     │
  ┌────────┐               │  ┌─────────────────────────────┐    │
  │  Guest │───────────────┼─►│ Register / Onboarding       │    │
  │        │───────────────┼─►│ Login (Email/Google/2FA)     │    │
  │        │───────────────┼─►│ View Public Notes/Sessions   │    │
  └────────┘               │  │ Browse Landing & SEO Pages   │    │
                           │  └─────────────────────────────┘    │
                           │                                     │
  ┌────────┐               │  ┌─────────────────────────────┐    │
  │Student │───────────────┼─►│ Search & Discover Partners   │    │
  │ (Auth) │───────────────┼─►│ Send/Accept Partner Requests │    │
  │        │───────────────┼─►│ Chat (text/image/file/voice) │    │
  │        │───────────────┼─►│ Create/Join Study Sessions   │    │
  │        │───────────────┼─►│ Start/Join Video Meetings    │    │
  │        │───────────────┼─►│ Screen Share in Meetings     │    │
  │        │───────────────┼─►│ Create/Edit/Publish Notes    │    │
  │        │───────────────┼─►│ Like/Comment/Bookmark Notes  │    │
  │        │───────────────┼─►│ Use AI Assistant             │    │
  │        │───────────────┼─►│ Track Study Time & Streaks   │    │
  │        │───────────────┼─►│ Manage Profile & Settings    │    │
  │        │───────────────┼─►│ View Notifications           │    │
  │        │───────────────┼─►│ Enable 2FA / Manage Sessions │    │
  │        │───────────────┼─►│ Report Users                 │    │
  └────────┘               │  └─────────────────────────────┘    │
                           │                                     │
  ┌────────┐               │  ┌─────────────────────────────┐    │
  │Meeting │───────────────┼─►│ Mute/Remove Participants     │    │
  │  Host  │───────────────┼─►│ Promote to Co-host           │    │
  │        │───────────────┼─►│ End Meeting for All          │    │
  │        │───────────────┼─►│ Lock Room / Toggle Settings  │    │
  └────────┘               │  └─────────────────────────────┘    │
                           │                                     │
  ┌────────┐               │  ┌─────────────────────────────┐    │
  │  Cron  │───────────────┼─►│ Send Session Reminders       │    │
  │  Job   │───────────────┼─►│ Check Streak Expiry          │    │
  │        │───────────────┼─►│ Process Scheduled Notifs     │    │
  └────────┘               │  └─────────────────────────────┘    │
                           └─────────────────────────────────────┘
```

### 2. Class Diagram (Database Models)

```
┌──────────────────────────────┐       ┌──────────────────────────┐
│            User              │       │           Note           │
├──────────────────────────────┤       ├──────────────────────────┤
│ _id: ObjectId                │       │ _id: ObjectId            │
│ email: String (unique)       │       │ title: String            │
│ username: String (unique)    │       │ content: String          │
│ password: String (hidden)    │       │ author: → User           │
│ nickname: String             │       │ subject: String          │
│ profileImage: String (URL)   │       │ tags: [String]           │
│ subjects: [String]           │       │ visibility: enum         │
│ level: String                │       │ allowedUserIds: [→ User] │
│ learningStyle: String        │       │ attachments: [Object]    │
│ availableTimes: [Object]     │       │ likeCount: Number        │
│ location: Object             │       │ viewCount: Number        │
│ stats: Object (streak, hrs)  │       │ isPublished: Boolean     │
│ preferences: Object          │       │ isDeleted: Boolean       │
│ isOnboarded: Boolean         │       └──────────┬───────────────┘
│ isEmailVerified: Boolean     │                  │ 1:N
│ twoFactorEnabled: Boolean    │        ┌─────────┼─────────┐
│ isDeleted: Boolean           │        ▼         ▼         ▼
├──────────────────────────────┤   ┌────────┐┌────────┐┌────────┐
│ + addRefreshToken()          │   │Comment ││NoteLike││NoteView│
│ + removeRefreshToken()       │   │────────││────────││────────│
└──────────┬───────────────────┘   │note    ││note    ││note    │
           │                       │author  ││user    ││viewer  │
           │ 1:N                   │content ││likedAt ││viewedAt│
           │                       └────────┘└────────┘└────────┘
     ┌─────┼──────┬──────────┬──────────┬──────────┐
     ▼     ▼      ▼          ▼          ▼          ▼
┌────────┐┌──────────┐┌───────────┐┌─────────┐┌──────────────┐
│Session ││Meeting   ││Conversatn ││AIConvers ││PartnerReqst  │
│────────││──────────││───────────││─────────││──────────────│
│title   ││roomId    ││particpnts ││user     ││sender → User │
│subject ││hostId    ││type       ││messages ││receiver→User │
│creator ││type      ││directKey  ││title    ││status: enum  │
│sched.  ││particpnt ││userSettng ││model    ││message       │
│particp ││settings  ││lastMsg    ││tokens   ││createdAt     │
│roomId  ││status    ││           ││         ││              │
│isActive││converId  ││     │     ││         ││              │
└────────┘└──────────┘│     │ 1:N ││         │└──────────────┘
                      │     ▼     │└─────────┘
                      │┌─────────┐│
                      ││ Message ││
                      ││─────────││
                      ││conversat││
                      ││sender   ││
                      ││content  ││
                      ││type:enum││  text|image|file|voice|system
                      ││fileUrl  ││
                      ││meta     ││  durationMs/mime (voice)
                      ││replyTo  ││
                      ││readBy[] ││
                      │└─────────┘│
                      └───────────┘

┌──────────────────┐ ┌───────────────┐ ┌───────────────────┐
│  LoginSession    │ │  Notification │ │  WeeklyActivity   │
│──────────────────│ │───────────────│ │───────────────────│
│ userId → User    │ │ recipient     │ │ user → User       │
│ deviceId         │ │ sender        │ │ weekStart: Date   │
│ ipAddress        │ │ type: enum    │ │ dailyStudyMinutes │
│ location: Object │ │ title, message│ │   [Mon..Sun]      │
│ device: Object   │ │ link          │ └───────────────────┘
│ isCurrent        │ │ uniqueKey     │
│ isActive         │ │ metadata      │ ┌───────────────────┐
│ expiresAt (TTL)  │ │ severity      │ │    Bookmark       │
└──────────────────┘ └───────────────┘ │───────────────────│
                                       │ user → User       │
┌──────────────────┐ ┌───────────────┐ │ note → Note       │
│PendingRegistratn │ │VerifctnToken  │ └───────────────────┘
│──────────────────│ │───────────────│
│ email            │ │ userId → User │ ┌───────────────────┐
│ onboardingToken  │ │ token (hashed)│ │      Room         │
│ draft: Object    │ │ type: enum    │ │───────────────────│
│ expiresAt (24h)  │ │ expiresAt(10m)│ │ conversation      │
└──────────────────┘ └───────────────┘ │ createdBy → User  │
                                       │ participants[]    │
┌──────────────────┐ ┌───────────────┐ │ type: enum        │
│    PushToken     │ │    Report     │ │ isActive          │
│──────────────────│ │───────────────│ └───────────────────┘
│ userId → User    │ │ reporter      │
│ platform: enum   │ │ targetUser    │
│ token (unique)   │ │ reason: enum  │
│ deviceId         │ │ status: enum  │
└──────────────────┘ └───────────────┘
```

**20 models total → 20 MongoDB collections**

### 3. Sequence Diagram — Send Message

```
┌──────┐         ┌──────────┐       ┌──────────┐      ┌─────────┐      ┌──────────┐
│Client│         │Socket.IO │       │  Chat    │      │ MongoDB │      │Recipient │
│  A   │         │ Server   │       │ Handler  │      │         │      │ Client B │
└──┬───┘         └────┬─────┘       └────┬─────┘      └────┬────┘      └────┬─────┘
   │  SEND_MESSAGE    │                  │                  │               │
   │ {chatId,content, │                  │                  │               │
   │  type:'voice'}   │                  │                  │               │
   │─────────────────►│                  │                  │               │
   │                  │  handleSend()    │                  │               │
   │                  │─────────────────►│                  │               │
   │                  │                  │ Message.create() │               │
   │                  │                  │─────────────────►│               │
   │                  │                  │    { _id, ... }  │               │
   │                  │                  │◄─────────────────│               │
   │                  │                  │                  │               │
   │                  │                  │ Conversation     │               │
   │                  │                  │ .updateLastMsg() │               │
   │                  │                  │─────────────────►│               │
   │                  │                  │                  │               │
   │                  │  NEW_MESSAGE     │                  │               │
   │                  │◄─────────────────│                  │               │
   │                  │                                     │               │
   │                  │─── emit NEW_MESSAGE ───────────────────────────────►│
   │                  │                                     │               │
   │  MESSAGE_SENT    │                                     │               │
   │  (ack + msgId)   │                                     │               │
   │◄─────────────────│                                     │               │
   │                  │                                     │               │
```

### 4. Sequence Diagram — Join Meeting (WebRTC)

```
┌────────┐        ┌──────────┐        ┌──────────┐        ┌────────┐
│New Peer│        │Socket.IO │        │ Meeting  │        │Existing│
│  (A)   │        │ Server   │        │ State Svc│        │Peer (B)│
└───┬────┘        └────┬─────┘        └────┬─────┘        └───┬────┘
    │ JOIN_MEETING     │                   │                   │
    │ {meetingId}      │                   │                   │
    │─────────────────►│                   │                   │
    │                  │ addParticipant()  │                   │
    │                  │──────────────────►│                   │
    │                  │                   │                   │
    │ MEETING_STATE    │                   │                   │
    │ {participants,   │                   │                   │
    │  shouldOffer:    │                   │                   │
    │  false}          │                   │                   │
    │◄─────────────────│                   │                   │
    │                  │                   │                   │
    │                  │ PARTICIPANT_JOINED │                  │
    │                  │ {userId:A,         │                  │
    │                  │  shouldOffer:true} │                  │
    │                  │──────────────────────────────────────►│
    │                  │                   │                   │
    │                  │                   │    WEBRTC_OFFER   │
    │                  │                   │    {sdp, to: A}   │
    │                  │◄──────────────────────────────────────│
    │  WEBRTC_OFFER    │                   │                   │
    │  {sdp, from: B}  │                   │                   │
    │◄─────────────────│                   │                   │
    │                  │                   │                   │
    │ WEBRTC_ANSWER    │                   │                   │
    │ {sdp, to: B}     │                   │                   │
    │─────────────────►│                   │                   │
    │                  │──── WEBRTC_ANSWER ────────────────────►│
    │                  │                   │                   │
    │◄─── ICE_CANDIDATE ──── bidirectional ───────────────────►│
    │                  │                   │                   │
    │◄═══════ P2P Media Stream (audio/video) ═════════════════►│
    │                  │                   │                   │
```

### 5. Sequence Diagram — Authentication (Login + 2FA)

```
┌──────┐         ┌──────────┐       ┌──────────┐      ┌─────────┐
│Client│         │  Auth    │       │  Login   │      │ MongoDB │
│      │         │Controller│       │ActivitySvc│      │         │
└──┬───┘         └────┬─────┘       └────┬─────┘      └────┬────┘
   │ POST /auth/login  │                 │                  │
   │ {email, password}  │                │                  │
   │───────────────────►│                │                  │
   │                   │ User.findOne()  │                  │
   │                   │────────────────────────────────────►│
   │                   │           user  │                  │
   │                   │◄────────────────────────────────────│
   │                   │                 │                  │
   │                   │ bcrypt.compare() │                 │
   │                   │                 │                  │
   │        ┌──────────┤ if 2FA enabled  │                  │
   │        │ YES      │                 │                  │
   │        ▼          │                 │                  │
   │ {requires2FA,     │                 │                  │
   │  tempToken}       │                 │                  │
   │◄──────────────────│                 │                  │
   │                   │                 │                  │
   │ POST /auth/2fa/   │                 │                  │
   │  login/verify     │                 │                  │
   │ {tempToken, code} │                 │                  │
   │───────────────────►│                │                  │
   │        └──────────►│                │                  │
   │                   │ recordSession() │                  │
   │                   │────────────────►│                  │
   │                   │                 │ LoginSession     │
   │                   │                 │ .create()        │
   │                   │                 │─────────────────►│
   │                   │                 │ notifyLogin      │
   │                   │                 │ Recorded()       │
   │                   │◄────────────────│                  │
   │                   │                 │                  │
   │ {token,           │                 │                  │
   │  refreshToken,    │                 │                  │
   │  user}            │                 │                  │
   │◄──────────────────│                 │                  │
```

### 6. Activity Diagram — Study Streak Flow

```
                    ┌───────────────┐
                    │  User on any  │
                    │  authed page  │
                    └───────┬───────┘
                            │
                            ▼
                    ┌───────────────┐
                    │  Tab visible? │
                    └───┬───────┬───┘
                    NO  │       │ YES
                        ▼       ▼
               ┌──────────┐ ┌───────────────┐
               │  Pause   │ │ Start 5-min   │
               │  timer   │ │ interval timer│
               └──────────┘ └───────┬───────┘
                                    │
                                    ▼
                            ┌───────────────┐
                            │  5 min elapsed│
                            │  (or tab hide)│
                            └───────┬───────┘
                                    │
                            ┌───────▼───────┐
                            │ POST /streak/ │
                            │ tick {min,tz} │
                            └───────┬───────┘
                                    │
                            ┌───────▼────────────┐
                            │ streakExpiresAt     │
                            │ passed?             │
                            └───┬────────────┬───┘
                            YES │            │ NO
                                ▼            ▼
                     ┌──────────────┐ ┌──────────────────┐
                     │ Reset streak │ │ Window > 24h old?│
                     │ to 0, notify │ └──┬───────────┬───┘
                     │ streak_lost  │ YES│           │NO
                     └──────────────┘    ▼           ▼
                              ┌──────────────┐ ┌──────────────┐
                              │ Drop stale   │ │ Add minutes  │
                              │ minutes, open│ │ to current   │
                              │ fresh window │ │ cycle        │
                              └──────┬───────┘ └──────┬───────┘
                                     │                │
                                     └───────┬────────┘
                                             │
                                     ┌───────▼────────┐
                                     │ cycleMinutes   │
                                     │ >= 30?         │
                                     └──┬──────────┬──┘
                                     NO │          │ YES
                                        ▼          ▼
                               ┌──────────┐ ┌──────────────────┐
                               │ Save     │ │ streak++         │
                               │ progress │ │ expiresAt=now+24h│
                               │ & return │ │ notify earned    │
                               └──────────┘ │ check milestones │
                                            └──────────────────┘
```

### 7. Activity Diagram — Voice Message Recording

```
                  ┌─────────────────┐
                  │ User taps voice │
                  │ record button   │
                  └────────┬────────┘
                           │
                  ┌────────▼────────┐
                  │ Email verified? │
                  └───┬─────────┬───┘
                  NO  │         │ YES
                      ▼         ▼
             ┌────────────┐ ┌──────────────────┐
             │Show verify │ │getUserMedia()    │
             │prompt      │ │{audio:true}      │
             └────────────┘ └────────┬─────────┘
                                     │
                            ┌────────▼─────────┐
                            │ Permission       │
                            │ granted?         │
                            └───┬──────────┬───┘
                            NO  │          │ YES
                                ▼          ▼
                       ┌──────────┐ ┌──────────────────────┐
                       │Alert:    │ │Start MediaRecorder   │
                       │mic denied│ │Create AudioContext +  │
                       └──────────┘ │AnalyserNode          │
                                    │Start 2-min timer     │
                                    └────────┬─────────────┘
                                             │
                                    ┌────────▼──────────────┐
                                    │ Show recording UI:    │
                                    │ • Cancel button       │
                                    │ • Live canvas waveform│
                                    │   (VoiceWaveform.tsx) │
                                    │ • Elapsed timer       │
                                    │ • Send button         │
                                    └───┬──────────┬────────┘
                                        │          │
                               User     │          │ User taps send
                               cancels  │          │ OR 2-min auto-stop
                                        ▼          ▼
                               ┌──────────┐ ┌──────────────────┐
                               │ Discard  │ │ Create WebM blob │
                               │ recording│ │ from chunks      │
                               └──────────┘ └────────┬─────────┘
                                                     │
                                            ┌────────▼─────────┐
                                            │ Upload to        │
                                            │ Cloudinary       │
                                            └────────┬─────────┘
                                                     │
                                            ┌────────▼──────────┐
                                            │ sendMessage()     │
                                            │ type:'voice'      │
                                            │ meta:{durationMs} │
                                            └───────────────────┘
```

### 8. State Machine Diagram — Meeting Lifecycle

```
                          ┌──────────────┐
                          │              │
              ┌───────────│  SCHEDULED   │
              │           │              │
              │           └──────┬───────┘
              │                  │ host starts / scheduledFor reached
              │                  ▼
              │           ┌──────────────┐
              │           │              │    participant joins
              │           │    ACTIVE    │◄──────────────────────┐
              │           │              │                       │
              │           └──┬───┬───┬───┘                       │
              │              │   │   │                           │
              │   host ends  │   │   │ participant leaves        │
              │   for all    │   │   │ (grace: 30s)              │
              │              │   │   │                           │
              │              │   │   └──►┌─────────────────┐     │
              │              │   │       │  DISCONNECTED   │─────┘
              │              │   │       │  (grace period) │  reconnect
              │              │   │       └────────┬────────┘  within 30s
              │              │   │                │
              │              │   │                │ grace expired
              │              │   │                ▼
              │              │   │       ┌─────────────────┐
              │              │   │       │    REMOVED      │
              │              │   │       │ (from meeting)  │
              │              │   │       └─────────────────┘
              │              │   │
              │              ▼   │ last participant leaves
              │     ┌────────────▼──┐
              │     │               │
              │     │     ENDED     │
              │     │               │
              │     └───────────────┘
              │
              │ host/system cancels
              ▼
       ┌──────────────┐
       │              │
       │  CANCELLED   │
       │              │
       └──────────────┘

Participant Role Transitions:
  participant ──promote──► co-host ──promote──► host
  host leaves ──► co-host (earliest) becomes host
  no co-host  ──► participant (earliest) becomes host
  nobody left ──► meeting ENDED
```

### 9. State Machine Diagram — User Account Lifecycle

```
       ┌──────────────────┐
       │                  │
       │ PendingRegistr.  │  POST /onboarding/initiate
       │ (draft, 24h TTL) │
       │                  │
       └────────┬─────────┘
                │ POST /onboarding/complete
                ▼
       ┌──────────────────┐
       │                  │
       │  ACTIVE (normal) │◄───────────────────────────────┐
       │  isDeleted:false │                                │
       │  status:'active' │                                │
       └──┬───┬───┬───┬───┘                                │
          │   │   │   │                                    │
          │   │   │   │ admin suspends                     │
          │   │   │   └──────►┌─────────────────┐          │
          │   │   │           │   SUSPENDED     │          │
          │   │   │           │ suspension.until│──────────┘
          │   │   │           │ suspension.reason  expires
          │   │   │           └────────┬────────┘
          │   │   │                    │ admin bans
          │   │   │ N failed logins    ▼
          │   │   │              ┌─────────────────┐
          │   │   └─────────────►│    BANNED       │
          │   │    (lockUntil)  │ (permanent)     │
          │   │                 └─────────────────┘
          │   │
          │   │ user deactivates
          │   └──────►┌─────────────────┐
          │           │ SOFT DELETED    │
          │           │ isDeleted: true │
          │           │ deletedAt: Date │
          │           │ (email reusable)│
          │           └─────────────────┘
          │
          │ login from new device
          └──────►  login_recorded notification
                    + security_new_device_login (if new device)
```

### 10. State Machine Diagram — Study Streak

```
                ┌────────────────────┐
                │   NO STREAK        │
                │   currentStreak: 0 │
                │   cycleMinutes: 0  │
                └────────┬───────────┘
                         │ user studies (tick)
                         ▼
                ┌────────────────────┐
                │   ACCUMULATING     │
                │   window open      │    cycleMinutes < 30
                │   cycleMinutes: N  │◄──── tick adds minutes
                └────────┬───────┬───┘
                         │       │
            >= 30 min    │       │ window > 24h
            reached      │       │ without qualifying
                         │       ▼
                         │  ┌──────────────────┐
                         │  │  WINDOW EXPIRED  │
                         │  │  drop minutes    │──► back to NO STREAK
                         │  │  reset window    │    or ACCUMULATING
                         │  └──────────────────┘    (streak preserved)
                         │
                         ▼
                ┌────────────────────────┐
                │  QUALIFIED (PROTECTED) │
                │  streak++              │
                │  expiresAt = now + 24h │
                │  (no double increment) │
                └────────┬───────────────┘
                         │
                         │ 24h passes
                         ▼
                ┌────────────────────┐     user qualifies again
                │  EXPIRY WINDOW     │────────────►  QUALIFIED
                │  must hit 30 min   │              (streak++)
                │  again within 24h  │
                └────────┬───────────┘
                         │
                         │ failed to hit 30 min
                         ▼
                ┌────────────────────┐
                │  STREAK LOST       │
                │  currentStreak = 0 │──► back to NO STREAK
                │  notify user       │
                └────────────────────┘
```
