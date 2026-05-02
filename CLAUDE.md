# StudyNest — Claude Code Guide

> **Production URL:** https://studynest.dev | **Main work branch:** `dev`

---

## HOW TO WORK ON THIS CODEBASE

Read this section first, every time.

### Adding a new backend feature

1. **Route** goes in `backend/routes/<domain>.js` — pick auth level:
   - `fullAuth = [authenticate, requireOnboarded, requireEmailVerified]` — any mutation (POST/PUT/PATCH/DELETE)
   - `readAuth = [authenticate, requireOnboarded]` — reads
   - No middleware — only truly public endpoints (landing page previews, auth initiation)
2. **Controller** goes in `backend/controllers/<domain>.controller.js`
3. **Mount** in `backend/app.js` under both `/api/v1` and `/api` prefixes
4. **Invalidate cache** — if the mutation changes user/note/session data, call `cacheManager.invalidateUser(userId)` so versioned list caches refresh immediately
5. **Emit socket event** if the change should propagate in real-time — use `SOCKET_EVENTS.<KEY>` from `shared/socketEvents.cjs`, never a raw string
6. **Create notification** via `notificationService.notify(io, opts)` if user action warrants one

### Adding a new frontend feature

1. **Fetch data** with a TanStack Query `useQuery` or `useInfiniteQuery` — never fetch directly inside a component body
2. **Mutate data** with `useMutation` + invalidate the relevant query key on `onSuccess`
3. **Query key conventions** — follow existing patterns (see §TanStack Query Keys in this file)
4. **Real-time** — add socket event listener in `useSocketInvalidation.ts` if server pushes changes; import event names from `@shared/socketEvents.cjs`
5. **Loading state** — always use a `<Skeleton>` component from `src/components/common/Skeletons.tsx`, never a spinner
6. **Colours** — always use `var(--bg-primary)`, `var(--text-primary)`, etc. — never hardcode hex/rgb
7. **New socket event** — add to `shared/socketEvents.cjs` first, then use `SOCKET_EVENTS.<KEY>` everywhere
8. **i18n** — any user-visible string needs a key in `src/i18n/`; run `npm run audit:i18n` to catch gaps

### Touching auth routes

- Check `backend/middleware/auth.js` before adding/changing middleware on a route
- `authenticate` validates JWT **and** checks the LoginSession is still active — removing it breaks security audit trails
- `requireEmailVerified` blocks users who signed up but haven't verified email; don't remove it from mutating routes
- The frontend's `403 SESSION_TERMINATED` intercept fires `auth:forced-logout` → clears localStorage → redirects to `/login`; don't change this flow without updating the frontend interceptor

### Common traps to avoid

| Trap | Why it breaks | What to do instead |
|------|--------------|-------------------|
| Storing base64 image in DB | User model validator throws, request 500s | Upload to Cloudinary first, store `secure_url` |
| Raw socket event string `'new_message'` | Typos, impossible to refactor | Use `SOCKET_EVENTS.NEW_MESSAGE` from `shared/socketEvents.cjs` |
| `isDeleted: true` user matching unique index | Partial unique index only covers active users | Query must include `isDeleted: { $ne: true }` to avoid ghost matches |
| Fetching in component body without Query | Bypasses cache, causes re-fetch storms | Wrap in `useQuery`, pass `staleTime` |
| Hardcoded colour classes | Breaks themed views (rose/dark/auto) | Use `text-theme-primary` utility or `var(--text-primary)` |
| Missing `onboardingAuth` on `/onboarding/*` routes | Onboarding token ≠ full JWT — wrong middleware silently passes or blocks wrong users | Use `onboardingAuth` (not `authenticate`) |
| Skipping `cacheManager.invalidateUser()` after mutation | Stale cached profile/list served to clients | Always invalidate after user/note/session mutations |
| Creating a direct conversation without `directKey` dedup | Race condition creates duplicate DM threads | Use `Conversation.findOrCreateDirectConversation()` |
| Google user gets generic "invalid credentials" on password login | No password set for Google-only accounts | Backend returns `GOOGLE_ACCOUNT` error code; frontend shows targeted message with Google sign-in and Forgot Password links |

---

## Project Overview

StudyNest is a study-partner matching + collaboration platform:

- **Partner discovery** — filter by subjects, style, location, schedule, level
- **Real-time chat** — DMs + group chats; text, image, file, voice messages; typing, read receipts, pin/archive/mute
- **Study sessions** — schedule, join, start/end sessions
- **Meeting rooms** — instant WebRTC video from chat; host/co-host/participant roles; screen share; in-call chat
- **Notes** — markdown notes with visibility controls, likes, comments, bookmarks
- **AI assistant** — Gemini chat, file analysis, study plan, title generation
- **Streaks & activity** — 30-min daily goal; weekly chart
- **Notifications** — in-app + socket + web push
- **2FA** — email OTP, TOTP app, SMS; trusted devices
- **PWA** — service worker + push tokens

---

## Monorepo Layout

```
StudyNest/
├── src/                    # React + TypeScript frontend (Vite)
│   ├── components/
│   │   ├── Auth/           # Login, Signup, ForgotPassword, TwoFactorLogin
│   │   ├── common/         # Shared UI (Skeletons, NoteCard, MediaGrid, …)
│   │   ├── meeting/        # MeetingRoom + all video call components/hooks
│   │   ├── pages/          # Route-level pages + public SEO pages
│   │   └── ui/             # Primitives (Toast, Icon, LikeButton, MarkdownRenderer)
│   ├── contexts/           # Auth, Theme, Language, Toast, ChatHistory, Navigation, Performance
│   ├── hooks/              # All custom hooks
│   ├── i18n/               # en/ar translations + LanguageProvider
│   ├── services/api/       # Axios client + domain service modules
│   ├── types/              # TypeScript interfaces (user, message, note, session, partner, common)
│   ├── utils/              # validation, bookmarks, serviceWorker, phoneValidation
│   └── workers/            # Web Workers (dataProcessor, mediaProcessor)
├── backend/
│   ├── config/             # database, cloudinary, redis, logger
│   ├── controllers/        # One file per domain
│   ├── helpers/            # accessControl.js (canAccessNote, canAccessSession, canJoinSession)
│   ├── jobs/               # notificationScheduler.js (cron every minute)
│   ├── middleware/         # auth, cache, errorHandler, performance, socketAuth
│   ├── models/             # 20 Mongoose models
│   ├── routes/             # Express routers
│   ├── services/           # email, notification, push, token, otp, streak, meetingState, loginActivity
│   ├── sockets/            # socketHandlers, chatHandlers, presenceHandlers, sessionHandlers
│   └── tests/              # Jest integration tests
├── shared/
│   ├── socketEvents.cjs    # ← SINGLE SOURCE OF TRUTH for all Socket.IO event names
│   └── meetingContracts.cjs # Meeting participant schema, role constants, heartbeat timings
└── public/                 # Static assets (sw.js, logos, favicon)
```

---

## Commands

### Frontend (root)

| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server — **port 5175** |
| `npm run build` | Production build → `dist/` |
| `npm run lint` | ESLint |
| `npm run start:dev` | Start frontend + backend together |
| `npm run stop:dev` | Kill all dev processes |
| `npm run health` | Check service health |
| `npm run audit:i18n` | Find missing translation keys |

### Backend (`cd backend`)

| Command | Description |
|---------|-------------|
| `npm start` | Production start (`start.js`) |
| `npm run dev` | nodemon auto-reload |
| `npm test` | Jest integration tests (in-memory MongoDB) |
| `npm run lint` | ESLint |

### Ports (dev)

| Service | Port |
|---------|------|
| Frontend (Vite) | 5175 |
| Backend API | 3001 |
| MongoDB | 27017 |
| Redis (optional) | 6379 |

Vite proxies `/api` and `/socket.io` → `http://localhost:3001`.

---

## Tech Stack

### Frontend

| Tool | Purpose |
|------|---------|
| React 18 + TypeScript | UI, strict types |
| Vite 6 | Build; `@` → `src/`, `@shared` → `shared/` |
| Tailwind CSS 3 | Utility CSS + CSS variable theme system |
| TanStack Query v5 | Server state cache + mutations |
| React Router DOM v7 | Routing |
| Framer Motion | Animations |
| React Hook Form + Zod | Forms + validation |
| Socket.IO Client 4 | Real-time |
| shadcn/ui | Component primitives |

### Backend

| Tool | Purpose |
|------|---------|
| Node.js ≥ 20 + Express 4 | HTTP server |
| Mongoose 8 | MongoDB ODM |
| Socket.IO 4 | WebRTC signaling + chat + presence |
| JWT (15m access, 7d refresh) + bcryptjs | Auth |
| Upstash Redis | Caching (optional, graceful fallback) |
| Cloudinary | All image/file storage |
| Nodemailer | Transactional email |
| Winston | Structured logging → `backend/logs/` |
| Helmet + rate-limit + mongo-sanitize + xss + hpp | Security |
| Google Gemini API (`gemini-2.5-flash`) | AI features |

---

## Frontend Architecture

### Provider Nesting Order

```
AdaptivePerformanceProvider
  ThemeProvider
    LanguageProvider          ← i18n: en / ar
      ToastProvider
        AuthProvider          ← persists to localStorage
          ChatHistoryProvider
            SocketConnection  ← useSocket + useSocketInvalidation
              NavigationProvider
                PerformanceProvider
                  StudyTimeTracker
                  ToastContainer
                  VerificationBanner
                  <Routes>
```

### Route Table

| Path | Component | Auth |
|------|-----------|------|
| `/` | `Landing` | Public |
| `/login` | `Login` | Public |
| `/signup` | `Signup` | Public |
| `/forgot-password` | `ForgotPassword` | Public |
| `/onboarding` | `Onboarding` | onboarding token |
| `/study-partner-matching` … `/resources` | SEO pages | Public |
| `/dashboard` | `Dashboard` | **Protected** |
| `/profile/:userId`, `/@:userId` | `UserProfile` | **Protected** |
| `/sessions/:sessionId/room` | `SessionMeetingBridge` | **Protected** |
| `/sessions/:sessionId` | `SessionLanding` | Public (deep link) |
| `/notes/:noteId` | `NoteLanding` | Public (deep link) |
| `/meeting/:meetingId` | `Room → MeetingRoom` | **Protected** |
| `/s/:id`, `/n/:id` | Short-link redirects | Public |

`<Protect>`: unauthenticated → `/login`; not onboarded → `/onboarding`.

### Dashboard Tabs

`Dashboard.tsx` renders sub-pages by `?tab=`:
`home`, `find-partners`, `sessions`, `messages`, `notes`, `ai-assistant`, `bookmarks`, `activity`, `notifications`, `settings`

---

## Key Conventions

### API Response Shape

```json
{ "success": true, "data": { ... } }
{ "success": false, "error": { "code": "SOME_CODE", "message": "Human-readable" } }
```

### Auth Middleware Levels

```js
const fullAuth = [authenticate, requireOnboarded, requireEmailVerified];  // mutations
const readAuth = [authenticate, requireOnboarded];                          // reads
// No middleware                                                             // public previews
```

### Soft Deletes

`User`, `Note`, `Session` use `isDeleted + deletedAt`. **Never hard-delete users.** Partial unique indexes on `email`/`username` exclude soft-deleted records — allows email/username reuse after deletion.

### Socket Events

```js
// ✅ correct
socket.emit(SOCKET_EVENTS.NEW_MESSAGE, payload);

// ❌ wrong
socket.emit('new_message', payload);
```

Both backend and frontend import `SOCKET_EVENTS` from `shared/socketEvents.cjs`.

### TanStack Query Keys

| Resource | Key |
|----------|-----|
| Chat list | `['messages', 'chats']` |
| Messages in chat | `['messages', 'messages', chatId]` |
| Partner requests | `['partner-requests']` |
| Sessions | `['sessions']` |
| Notes | `['notes']` |
| Notifications | `['notifications']` |
| Unread count | `['unread-count']` |
| User stats | `['user-stats']` |

### Loading States

**Always skeleton, never spinner.** All skeleton components are in `src/components/common/Skeletons.tsx` — `PageSkeleton`, `CardSkeleton`, `NoteSkeleton`, etc. Match skeleton layout to the actual content layout.

### Theme / Colours

Six themes: `app-light`, `app-dark`, `standard-light`, `standard-dark`, `rose-light`, `auto`.
- Use `var(--bg-primary)`, `var(--text-primary)`, `var(--border-primary)` etc.
- Or Tailwind utilities: `bg-theme-primary`, `text-theme-primary`, `border-theme-primary`
- Glassmorphism: `backdrop-filter: blur(20–40px)` on cards/panels — **not** on interactive elements

### Images / Uploads

- Upload to Cloudinary first → store `secure_url` in DB
- Store `public_id` alongside URL (used to delete from Cloudinary later)
- **Never store base64 strings** — User model validator rejects them

### Error Handling (Frontend)

Axios interceptors in `src/services/api/`:
- `401 TOKEN_EXPIRED` → auto-refresh via `POST /api/auth/refresh`
- `401/403 SESSION_TERMINATED` or `ACCOUNT_INACTIVE` → fire `auth:forced-logout` DOM event → AuthProvider clears state + redirects to `/login`

### Study Time Tracking

`useRealisticTimeTracker` ticks to `POST /api/users/streak/tick`:
- Runs on **all authenticated pages** (not restricted to specific routes)
- Only when tab is foreground (page visible)
- At most every 5 minutes; caps tick at 5 min; flushes on visibility change/unmount
- 30 min/day threshold unlocks +1 streak; 24h window to reach it
- The Axios interceptor allows streak tick requests to trigger JWT token refresh (prevents silent 401 failures after the 15-min access token expires), but streak ticks never trigger forced logout on session revocation

### Conversation Deduplication

Direct DMs use `directKey = "smallerId:largerId"` (sorted). Always create via `Conversation.findOrCreateDirectConversation()` — it uses `findOneAndUpdate + upsert` to prevent duplicates under concurrent requests.

### Meeting Host Succession

When host leaves: co-host (earliest join) → participant (earliest join) → viewer → end meeting if empty.

### Heartbeat / Reconnect (Meetings)

- Client sends `PARTICIPANT_HEARTBEAT` every 15s
- Server marks stale after 45s no heartbeat
- 30s grace period on disconnect before removing from room
- Reconnect within grace → restore state, rejoin socket room

### Screen Share (Meetings)

- `getDisplayMedia` uses HD constraints: `{ width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 60 } }`
- Camera track is kept alive during screen share for local preview — moved to `cameraStream` state, not stopped
- The video transceiver sends the screen track to peers; local tile renders from `cameraStream`
- Remote sharer's small tile is hidden in `MeetingStage` (the hero screen share tile is sufficient)
- `mediaState.isVideoOn` stays unchanged when starting screen share — only `isScreenSharing` is set to `true`
- On stop, the kept-alive camera track is reused if still active; otherwise a new `getUserMedia` call restores it

### Voice Activity Detection (Meetings)

- Local voice activity is detected via a dedicated `AudioContext` + `AnalyserNode` in `useWebRTC`
- Separate from the audio mixer (screen share audio mixing) — runs independently
- Sampling via `requestAnimationFrame`; hysteresis thresholds: ON at avg > 18, OFF at avg < 10
- `isLocalSpeaking` state exposed from `useWebRTC`, consumed in `useMeetingDerivedState` as `localParticipant.isSpeaking`
- `ParticipantVideo` renders a green ring (`ring-2 ring-green-500`) when `isSpeaking` is true
- Monitor starts/stops with mic toggle (`toggleAudio`); cleaned up on unmount

### Login & Security Notifications

Every login (regular, Google, 2FA, onboarding complete) fires a `login_recorded` notification. These are "always-send" — they bypass **both** the `inApp` master toggle **and** per-category preference checks via the `ALWAYS_SEND` array in `notificationService.js`. The `ALWAYS_SEND` check is evaluated before any preference gate to ensure security notifications are never silently dropped.

**Delivery channels:**
1. **Database** — notification record saved → shows in notifications page
2. **Socket** — `notification_new` event emitted to `user_${userId}` room
3. **Browser Notification API** — fired from `NotificationsDropdown.tsx` on `notification_new` socket events; security events (`login_recorded`, `security_new_device_login`, `security_alert`) always fire, others only when tab is not visible
4. **In-app toast** — `login_recorded` shows an info toast; `security_new_device_login` / `security_alert` show a warning toast

**Race condition fix:** Login notification fires via `setImmediate()` before the frontend's socket connection is established. Both `useSocketInvalidation` and `NotificationsDropdown` listen for the socket `connect` event — `useSocketInvalidation` invalidates `['notifications']` + `['unread-count']` queries, and the dropdown refetches its preview after a short delay, ensuring missed notifications appear in both the page and dropdown.

**Permission prompt:** `AuthProvider` requests `Notification.requestPermission()` after successful login if permission is `'default'`.

### Voice Recording UI

The recording UI uses a responsive canvas-based waveform (`VoiceWaveform.tsx`):
- Canvas width is derived from its container's `clientWidth` (not hardcoded)
- Bar count scales with container width: `Math.floor(containerWidth / (barWidth + gap))`
- The container uses `flex-1 min-w-0` to fill available space
- Both `MessageComposer` and `FullScreenChatOverlay` use responsive gaps/padding: `gap-2 sm:gap-3`, `px-2 sm:px-3`, `p-2 sm:p-2.5`

### Streak Logic

`DAILY_GOAL_MINUTES = 30`. Each tick via `streakService.tickStudyMinutes()`:
1. Check if `streakExpiresAt` passed → reset if so
2. Add minutes to `currentCycleMinutes`
3. If `currentCycleMinutes >= 30` and not yet qualified → `qualifiedCurrentWindow = true`, streak++, `streakExpiresAt = now + 24h`
4. Fire notification at milestones: [3, 5, 10, 25, 50, 100] days

---

## Auth System (Summary)

| Flow | Entry point | Key steps |
|------|-------------|-----------|
| Register | `POST /api/onboarding/initiate` | Creates PendingRegistration (TTL 24h) → returns onboarding token |
| Onboarding | `PATCH /api/onboarding/step/:n` (1–3) | Saves draft to PendingRegistration |
| Complete | `POST /api/onboarding/complete` | Creates User from draft → full JWT |
| Login | `POST /api/auth/login` | bcrypt check → 2FA branch or issue tokens |
| 2FA | `POST /api/auth/2fa/login/verify` | OTP/TOTP verify → issue tokens |
| Google OAuth | `POST /api/auth/google` | Verify ID token → new user goes through onboarding |
| Refresh | `POST /api/auth/refresh` | Verify refresh JWT + DB check → new access token |
| Logout | `POST /api/auth/logout` | Remove refresh token from User array |
| Lockout | automatic | After N bad passwords: `lockUntil` set; resets on success |

JWT access: 15 min. Refresh: 7 days, stored hashed in User (max 5 kept). `LoginSession` records device/IP/geo per login for security dashboard. Every login (all paths: regular, Google OAuth, 2FA, onboarding) pushes a `login_recorded` notification — login history is visible in the notification feed.

---

## Deep Reference

Full tables for every model field, endpoint, socket event, service function, hook signature, and TypeScript type are in:

**[CLAUDE-REFERENCE.md](CLAUDE-REFERENCE.md)**

Sections:
- §1 All API Endpoints (100+)
- §2 All Database Models (20 models, every field)
- §3 All Socket Events (100+, with direction + payload)
- §4 Backend Services (tokenService, streakService, notificationService, meetingStateService, emailService, …)
- §5 Middleware exports
- §6 Frontend Hooks (every hook with params + return)
- §7 Context exports
- §8 API Service methods (auth, notes, partners, meetings, …)
- §9 TypeScript Types
- §10 Caching keys + TTLs
- §11 Deployment config + all env vars
- §12 Testing setup
