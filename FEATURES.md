# StudyNest — Feature Reference

Current implementation status based on direct codebase analysis (April 2026).

| Status | Meaning |
|--------|---------|
| ✅ Complete | Fully implemented and functional |
| ⚠️ Partial | Core exists but limited (noted) |
| ❌ Signaling only | Infrastructure exists; actual processing not implemented |

---

## Authentication & Identity

### Registration (Onboarding Flow)
✅ **Complete**

Multi-step wizard backed by `PendingRegistration` (TTL 24h):
1. Initiate — email + password → returns scoped onboarding JWT
2. Step 1 — username, date of birth (min age 13)
3. Step 2 — subjects, learning style, level
4. Step 3 — nickname, bio, avatar, university, interests, location
5. Complete — creates `User` from draft, issues full JWT

Files: `backend/controllers/register.controller.js`, `backend/routes/onboarding.js`, `src/components/pages/Onboarding.tsx`

### Login
✅ **Complete**

- Login by username or email
- bcrypt password verification (10 rounds default)
- JWT access token (15 min) + refresh token (7 days, max 5 stored per user)
- Account lockout after N failed attempts (`loginAttempts` / `lockUntil` on User)
- `LoginSession` record created with device info + geo-IP on every login
- Every login pushes a `login_recorded` notification (login history visible in notifications)
- New device logins additionally push a `security_new_device_login` warning notification
- Security notifications (`login_recorded`, `security_new_device_login`, `security_alert`) are in the `ALWAYS_SEND` list — they bypass user notification preference checks
- Browser Notification API fires for security events (always) and other notifications (when tab is not visible)
- `AuthProvider` requests `Notification.requestPermission()` after successful login
- Socket `connect` event triggers notification refetch to catch events missed during login race condition

Files: `backend/controllers/auth.controller.js`, `backend/services/loginActivityService.js`, `src/components/Auth/Login.tsx`

### Google OAuth
✅ **Complete**

- Google Sign-In button (`GoogleSignInButton.tsx`)
- Verify ID token via `google-auth-library`
- New Google users go through onboarding wizard
- Existing Google users get full JWT directly

Files: `backend/controllers/google.controller.js`, `src/components/Auth/GoogleSignInButton.tsx`

### Two-Factor Authentication
✅ **Complete**

- Methods: email OTP, TOTP authenticator app, SMS
- Enable/disable via settings
- Trusted devices bypass 2FA for a configured period
- Backup codes
- Re-request OTP during login

Files: `backend/controllers/twoFactor.controller.js`, `src/components/Auth/TwoFactorLogin.tsx`

### Password Reset
✅ **Complete**

Multi-step flow: username lookup → choose contact method (email/phone) → OTP sent → verify OTP → set new password.

Files: `backend/controllers/password.controller.js`, `src/components/Auth/ForgotPassword/`

### Email & Phone Verification
✅ **Complete**

- Send verification OTP to email or phone
- Confirm OTP to set `isEmailVerified` / `isPhoneVerified`
- Request email change (requires current password + OTP confirmation)
- Request phone change (OTP confirmation)
- Remove phone number

Files: `backend/controllers/email.controller.js`, `backend/controllers/phone.controller.js`

### Login Session Management
✅ **Complete**

- View all active login sessions with device/OS/browser/geo info
- Terminate a specific session
- Terminate all other sessions
- Toggle trusted device status per session
- Every login (regular, Google OAuth, 2FA, onboarding) creates a notification entry as login history
- Login history visible in notification feed (type: `login_recorded`, no dedup — every login logged)

Files: `backend/controllers/auth.controller.js`, `backend/services/loginActivityService.js`, `backend/services/notificationService.js`

### Token Refresh
✅ **Complete**

- Axios interceptor auto-retries on 401
- `POST /api/auth/refresh` validates refresh token from DB
- `SESSION_TERMINATED` → fires `auth:forced-logout` DOM event → full logout

Files: `backend/middleware/auth.js`, `src/services/api/`

---

## User Profile

### Profile Management
✅ **Complete**

- View/edit nickname, bio, subjects, interests, experiences
- Academic fields: major, department, academic year, expected graduation, institution
- Location (country, city), timezone
- Availability schedule: `[{ day, startTime, endTime }]`

Files: `backend/controllers/users.controller.js`, `src/components/Settings.tsx`

### Avatar Upload
✅ **Complete**

- Upload to Cloudinary (max 5 MB, JPEG/PNG/GIF/WebP)
- Auto-transformed: 400×400 fill crop, `quality: auto`
- Stores `secure_url` + `public_id` for deletion

Files: `backend/controllers/users.controller.js`

### Privacy Settings
✅ **Complete**

- Profile visibility: `public` / `partners` / `private`
- Show/hide online status, email, phone, study activity
- Private account mode (blocks partner requests)
- Focus mode — mutes all message notifications globally

Files: `backend/controllers/users.controller.js`, `src/components/Settings.tsx`

### User Statistics
✅ **Complete**

- Total study hours + minutes
- Current streak + longest streak + streak expiry
- Total study days, sessions joined, notes shared
- Rolling study window (30-min daily goal tracking)

Files: `backend/models/User.js`, `backend/services/streakService.js`

### User Search
✅ **Complete**

Full-text search + filters: subjects, institution, country/city, learning style, age range. Results sorted by match score or last seen. Cached 5 min.

Files: `backend/controllers/users.controller.js`, `backend/models/User.js` (`searchUsers` static)

---

## Partner System

### Partner Discovery
✅ **Complete**

- Browse users with filters: subjects, level, style, location, schedule
- Compatibility percentage displayed per user
- Match score computed in `partners.controller.js` (`calculateMatchPercentage`), no AI call
- Versioned cache (5 min); invalidated on profile updates

Files: `backend/controllers/partners.controller.js`, `src/components/pages/FindPartners/`

### Partner Requests
✅ **Complete**

- Send request with optional message
- View incoming/outgoing requests
- Accept or reject
- Cancel sent request
- Real-time socket notification to receiver

Files: `backend/controllers/partners.controller.js`, `src/hooks/usePartnerRequests.ts`

### Partner Management
✅ **Complete**

- List accepted partners with online status
- Remove partner (unfriend)
- Block user (removes from partner list + prevents future requests)
- Unblock user
- Report user (reason enum + details)

Files: `backend/controllers/partners.controller.js`

### Compatibility Scoring
✅ **Complete** — rule-based, computed in the Node backend

A rule-based weighted score computed in our own code, never fetched from a model. Factors: subject overlap (30%), learning style (20%), institution (15%), location (15%, country plus same city), interests (10%), age proximity (5%), language (5%). Academic level filters who appears in discovery; it does not contribute to the score. Availability is collected at onboarding but is not read by discovery or suggestions.

---

## Study Sessions

### Session CRUD
✅ **Complete**

- Create with title, description, subject, scheduled time, duration (5–480 min)
- Visibility: `public` / `partners` / `specific` (allowed user list)
- Max participants: 2–50 (default 50)
- Edit, cancel, delete
- Deep-link sharing (`/sessions/:id` + short link `/s/:id`)

Files: `backend/controllers/sessions.controller.js`, `src/components/pages/StudySessions.tsx`

### Session Participation
✅ **Complete**

- Join/leave/start/end
- Creator and participants always have access
- `canJoinSession` access control enforced
- Real-time participant count via socket events

Files: `backend/sockets/sessionHandlers.js`

### Session Activity Tracking
✅ **Complete**

- Per-participant `studyTime` tracked in session
- `WeeklyActivity` updated: daily minutes per day-of-week
- Weekly goal setting (`POST /api/sessions/weekly-goal`)
- Activity stats: `GET /api/sessions/my-activity`

Files: `backend/models/Session.js`, `backend/models/WeeklyActivity.js`

### Session → Meeting Bridge
✅ **Complete**

`/sessions/:id/room` → `SessionMeetingBridge.tsx` creates or joins the meeting room associated with that session.

---

## Video Meetings

### Instant Meeting Creation
✅ **Complete**

`POST /api/meetings/instant` atomically:
1. Creates `Meeting` record
2. Creates a system `invite` message in the originating conversation
3. Emits `ROOM_CREATED` + `ROOM_INVITE_NOTIFICATION` socket events

Files: `backend/controllers/meetings.controller.js`

### WebRTC Video Calls
✅ **Complete**

- Mesh topology (each peer connects to every other peer)
- Signaling via Socket.IO: `meeting_webrtc_offer`, `meeting_webrtc_answer`, `meeting_webrtc_ice_candidate`
- New joiner answers; existing participants make offers (`shouldOffer` flag)
- Connection state tracking: `connecting` → `connected` → `reconnecting` → `failed`
- Network quality metrics: latency, packet loss, bandwidth
- `useWebRTC` hook manages all `RTCPeerConnection` instances

Files: `src/hooks/useWebRTC.ts`, `backend/sockets/socketHandlers.js`

### Meeting Room UI
✅ **Complete**

- Video grid layout via `useMeetingLayoutPolicy` with square tiles
- Glass-cockpit design: video tiles with 24px radius, floating control pill
- Active speaker detection with green glow ring (local via AudioContext analyser, remote via peer data)
- Screen share rendered as 2x-sized card (spans 2 cols × 2 rows) in the normal grid; remote sharer's small tile hidden to avoid duplication
- In-call chat panel
- Participants panel

Files: `src/components/meeting/MeetingRoom/`

### Host Controls
✅ **Complete**

Actions dispatched via `HOST_ACTION` socket event:
- Mute participant / Mute all
- Remove participant (kick)
- Promote to co-host
- End meeting (host only)

Host succession on host leave: co-host (earliest join) → participant → viewer → end if empty.

Files: `backend/sockets/socketHandlers.js`, `src/components/meeting/MeetingRoom/components/ParticipantsPanel.tsx`

### Screen Sharing
✅ **Complete**

- `getDisplayMedia()` with HD constraints (1920×1080, 30 fps)
- Track replaced on sender peer connections; camera kept alive for local preview via `cameraStream`
- `PARTICIPANT_SCREEN_SHARE_STARTED` / `SCREEN_SHARE_STOP` events
- Screen share displayed as a 2x card in the unified participant grid; remote sharer's small tile hidden
- Local user sees both their camera tile and the screen share hero tile simultaneously

Files: `src/hooks/useWebRTC.ts`

### Heartbeat & Reconnect
✅ **Complete**

- Client sends `PARTICIPANT_HEARTBEAT` every 15 s
- Server marks stale after 45 s; sweep runs every 60 s
- 30 s grace period on disconnect before removing from room
- Reconnect within grace → state restored, socket room rejoined

Files: `backend/services/meetingStateService.js`, `shared/meetingContracts.cjs`

### Meeting State Persistence
✅ **Complete**

In-memory `Map` + Redis write-through (TTL 4 h). State restored from Redis on server restart.

Files: `backend/services/meetingStateService.js`

### Recording
⚠️ **Signaling only**

`start_recording` / `stop_recording` socket events handled; `recording.startedAt` / `endedAt` / `duration` stored in `Meeting` model. **Actual video capture and file storage not implemented.**

---

## Messaging

### Direct Messages
✅ **Complete**

- Auto-create conversation on first message (`directKey` dedup prevents duplicates)
- Send text, image, file, voice messages
- `canSend` status check: blocks if user is blocked or not partners
- Reply threading (`replyTo` field)

Files: `backend/controllers/messages.controller.js`, `src/components/pages/Messages.tsx`

### Group Conversations
✅ **Complete**

- Create with 3+ participants
- Name, description, group avatar
- Add/remove members, toggle admin, leave group
- Group avatar upload to Cloudinary

Files: `backend/controllers/messages.controller.js`

### Message Features
✅ **Complete**

- Types: `text`, `image`, `file`, `voice`, `system`
- Subtype `invite` — rich invite cards for rooms, sessions, notes
- Read receipts (`readBy` array)
- Per-conversation unread counts
- Archive, pin, mute, category, hide (per-user settings)
- Mark all conversations as read, archive all

Files: `backend/models/Message.js`, `backend/models/Conversation.js`

### Voice Messages
✅ **Complete**

- Record via `MediaRecorder` API (WebM audio, mono, 48kHz)
- Echo cancellation, noise suppression, auto gain control
- Auto-stop at 2-minute limit (sends, not cancels); discards recordings under 500ms
- Cancel/send buttons appear during recording (replaces text input area)
- Live canvas-based waveform visualization via Web Audio API `AnalyserNode` (frequency data)
- `VoiceWaveform` component uses responsive container-based canvas sizing — bar count scales with available width
- Upload to Cloudinary via `POST /api/conversations/:id/upload`
- Stored as `type: 'voice'` message with `fileUrl`, `fileSize`, and `meta.durationMs`/`meta.mime`
- Playback with waveform UI in chat bubbles
- `useVoiceRecording` hook manages recording lifecycle; returns `{ isRecording, startRecording, sendRecording, cancelRecording, analyserRef, elapsedMs }`; guarded by email verification

Files: `src/components/pages/messages/hooks/useVoiceRecording.ts`, `src/components/pages/messages/components/MessageComposer.tsx`, `src/components/pages/messages/components/VoiceWaveform.tsx`

### Real-time Messaging
✅ **Complete**

- `join_conversation` / `leave_conversation` socket rooms
- `new_message` broadcast to conversation room
- `user_typing` / `user_stopped_typing` indicators
- `conversation_read` on mark-as-read

Files: `backend/sockets/chatHandlers.js`

### File Uploads in Chat
✅ **Complete**

- `POST /api/conversations/:id/upload-media` — uploads to Cloudinary (max 15 MB)
- Group avatar: `POST /api/conversations/upload-avatar`

---

## Notes

### Note CRUD
✅ **Complete**

- Create with title, content (markdown/html/text), subject, tags, visibility
- Visibility: `public` / `partners` / `only_me` / `specific` (allowed user list)
- Edit, delete (soft), version tracking
- Deep-link sharing (`/notes/:id` + short link `/n/:id`)
- Public preview endpoint (no auth required)

Files: `backend/controllers/notes.controller.js`, `src/components/pages/Notes/`

### File Attachments
✅ **Complete**

- Upload to Cloudinary (max 100 MB per file)
- Any file type; stores `{ name, url, type, size }`
- Attachment count denormalized on Note

Files: `backend/routes/notes.js`

### Note Discovery & Feed
✅ **Complete**

- Community feed: public + partners' notes
- Filter by subject, tags, visibility type
- Text search
- Trending notes: `(recentLikes × 3) + recentViews` score
- Infinite scroll pagination

Files: `backend/controllers/notes.controller.js`, `src/components/pages/Notes/`

### Engagement
✅ **Complete**

- Like / unlike (toggle); `likeCount` denormalized
- View tracking (`NoteView` model; unique per viewer)
- Bookmark / unsave; bookmarks page
- Nested comments with likes and replies
- Like count on comments

Files: `backend/models/Note.js`, `backend/models/Comment.js`, `backend/models/Bookmark.js`

---

## AI Features

### AI Chat Assistant
✅ **Complete**

- Gemini (`gemini-2.5-flash`) with conversation history
- User profile context included in system prompt
- File/image analysis in chat (`hasFile` flag)
- Conversation history persisted in `AIConversation` model
- In-meeting AI panel (`useMeetingAIAssistant`)
- Voice-to-text input (`useSpeechToText` + `POST /api/ai/voice-to-text`)

Files: `backend/controllers/ai.controller.js`, `src/components/pages/AIAssistant.tsx`

### Study Plan Generation
✅ **Complete**

`POST /api/ai/study-plan` — generates personalized study plan using user's subjects, level, and goals.

### Note Title Generation
✅ **Complete**

`POST /api/ai/generate-title` — suggests a title from note content.

### File Analysis
✅ **Complete**

`POST /api/ai/analyze-file` — sends file to Gemini for analysis (supports images and documents).

### Compatibility Scoring
✅ **Complete**

Computed by `calculateMatchPercentage` in `backend/controllers/partners.controller.js`. Both `/partners/discover` and `/partners/suggestions` use it. There is no AI endpoint for compatibility.

### Partner Matching Algorithm
✅ **Complete** — pure arithmetic in the Node backend, no model call

Factors: subject overlap (30%), learning style (20%), institution (15%), location (15%, country plus same city), interests (10%), age proximity (5%), language (5%). These sum to 100. Academic level, schedule and bio are NOT scored.

---

## Notifications

### In-App Notifications
✅ **Complete**

22+ notification types: `partner_request`, `partner_accepted`, `partner_rejected`, `session_invitation`, `session_started`, `session_reminder`, `session_cancelled`, `message_received`, `note_liked`, `note_commented`, `goal_achieved`, `streak_milestone`, `streak_lost`, `streak_expiry_warning`, `room_join`, `security_alert`, `security_new_device_login`, `login_recorded`, `activity_streak`, `comment_reply`, etc.

Per-category preferences; `uniqueKey` deduplication; soft delete. Security types (`login_recorded`, `security_new_device_login`, `security_alert`) bypass user preferences via `ALWAYS_SEND` array.

Files: `backend/models/Notification.js`, `backend/services/notificationService.js`

### Real-time Delivery
✅ **Complete**

`notify()` creates DB record + emits `notification_new` socket event to `user_{userId}` room. Unread count pushed via `notification:unread_count`. Frontend `NotificationsDropdown` also fires browser Notification API for security events (always) and other events (when tab not visible). `useSocketInvalidation` refetches notifications on socket `connect` to catch events missed during login.

### Scheduled Notifications
✅ **Complete**

`notificationScheduler.js` (cron every minute) with Redis distributed lock:
- T-60 min, T-30 min, T-15 min, T-0: session reminders to host + participants
- Daily: streak expiry check (`checkMissedDay`)

Files: `backend/jobs/notificationScheduler.js`

### Web Push Notifications
✅ **Complete**

- Register token: `POST /api/push-tokens` (`platform`, `token`, `deviceId?`)
- Unregister: `DELETE /api/push-tokens`
- `pushService.sendPushNotification(userId, payload)` sends to all active tokens
- `PushToken` model with `revokedAt` for deactivation

Files: `backend/services/pushService.js`, `backend/models/PushToken.js`

---

## Activity & Streaks

### Study Time Tracking
✅ **Complete**

`useRealisticTimeTracker` ticks to `POST /api/users/streak/tick` every 5 min while tab is foreground on **all authenticated pages**. Caps at 5 min per tick and 480 min/day. Streak tick requests trigger JWT token refresh on 401 (prevents silent failures after 15-min expiry) but never trigger forced logout.

Files: `src/hooks/useRealisticTimeTracker.ts`, `backend/services/streakService.js`

### Streak System
✅ **Complete**

- 30-min daily goal required for +1 streak
- 24-hour window to hit goal; streak resets if missed
- Milestones: 3, 5, 10, 25, 50, 100 days → `streak_milestone` notification
- Fields: `currentStreak`, `longestStreak`, `streakExpiresAt`, `currentCycleMinutes`, `qualifiedCurrentWindow`

Files: `backend/services/streakService.js`

### Weekly Activity
✅ **Complete**

`WeeklyActivity` model: 7-element array of daily minutes. Weekly goal, goal-achieved flag, session breakdown. Chart shown on Activity page.

Files: `backend/models/WeeklyActivity.js`, `src/components/pages/Activity.tsx`

---

## UI / UX

### Glassmorphism Design System
✅ **Complete**

2026 "liquid glass" aesthetic. Glass used as accent (cards, panels, headers, nav) — **not** on interactive elements (buttons, inputs, message bubbles).

Key classes: `.glass-card` (20px blur), `.glass-element` (18px), `.glass-modal` (40px), `.glass-nav-pill` (30px), `.glass-header` (25px)

### Themes
✅ **Complete**

6 themes via CSS class on `document.documentElement`:

| Theme | Description |
|-------|-------------|
| `app-light` | Brown + Silver, light |
| `app-dark` | Brown + Silver, dark |
| `standard-light` | Black + White, light |
| `standard-dark` | Black + White, dark |
| `rose-light` | Premium pink glassmorphism |
| `auto` | Follows system preference |

Theme class pattern: `theme-{name}`. Dark themes also add `dark` class for Tailwind.

### Skeleton Loading
✅ **Complete**

**No spinners anywhere.** Every loading state uses a skeleton matching the actual layout. All skeletons in `src/components/common/Skeletons.tsx`. Theme-aware (rose theme → pink skeletons).

### Language Support (i18n)
✅ **Complete**

English (`en`) and Arabic (`ar`, RTL). `useLanguage()` → `t(key)`. `npm run audit:i18n` finds missing keys.

Files: `src/i18n/`

### Floating Navigation Pill
✅ **Complete**

Centered bottom pill nav with `border-radius: 999px`, `backdrop-filter: blur(30px)`. Active state with glow. Theme-specific stroke (Arctic White for Rose theme).

### Responsive Design
✅ **Complete**

Mobile-first with Tailwind breakpoints. Mobile controls bottom sheet in meeting room (`MobileControlsModal`). Keyboard inset detection (`useKeyboardInset`).

### Page Transitions
✅ **Complete**

Framer Motion page transitions (`PageTransition.tsx`). Slide-over panels (`SlideOverPage.tsx`).

### Virtualized Lists
✅ **Complete**

`VirtualizedNotesList.tsx` for large note feeds using react-window.

### Infinite Scroll
✅ **Complete**

`useInfiniteScroll` hook (IntersectionObserver) used on notes feed, partner discovery, session list, messages.

---

## Performance

### Multi-layer Caching
✅ **Complete**

In-memory anti-stampede memo → Upstash Redis (configurable TTL) → MongoDB. Versioned list caches invalidated by incrementing a Redis counter — no key enumeration needed.

Files: `backend/middleware/cache.js`

### TanStack Query
✅ **Complete**

All server state via TanStack Query v5. `useSocketInvalidation` wires socket events → query invalidation so UI updates without polling.

### Web Workers
✅ **Complete**

`dataProcessor.ts` and `mediaProcessor.ts` — offloads heavy computation from main thread.

Files: `src/workers/`

### Code Splitting
✅ **Complete**

All route-level components lazy-loaded via `React.lazy()`.

### Service Worker / PWA
⚠️ **Partial**

SW registered; push tokens implemented. Full offline caching capability not implemented.

---

## Security

### Auth Security
✅ **Complete**

- bcrypt 10 rounds (configurable via `BCRYPT_ROUNDS`)
- JWT 15 min access; refresh rotation; max 5 refresh tokens per user
- Account lockout after N failed logins
- Trusted device management for 2FA bypass
- LoginSession audit trail with device/geo info + per-login notification history

### API Security
✅ **Complete**

- Helmet.js (CSP configured for Google Auth + Cloudinary)
- CORS allowlist: `studynest.dev`, `www.studynest.dev`, `localhost:5173/5175/3000`
- Rate limiting: 1000 req/15 min prod, 10000 dev
- `express-mongo-sanitize` (NoSQL injection)
- `xss` body sanitization
- `hpp` (HTTP parameter pollution)
- `compression`

### Data Security
✅ **Complete**

- Sensitive User fields hidden (`select: false`): password, refreshTokens, googleId, twoFactorSecret, trustedDevices, blockedUsers, banHistory, loginAttempts, lockUntil
- Partial unique indexes allow soft-deleted users to reuse email/username
- OTP tokens bcrypt-hashed in `VerificationToken` model (10 min TTL)
- Base64 images rejected at model level

---

## Email

### Transactional Email
✅ **Complete**

Nodemailer SMTP (pooled, 3 connections, 8s timeout).

| Email | Trigger |
|-------|---------|
| OTP (forgot-password) | `POST /api/auth/forgot-password` |
| OTP (email verification) | `POST /api/auth/send-email-verification` |
| OTP (2FA) | 2FA login flow |
| Welcome | Account creation complete |
| Security alert | New device login |

Files: `backend/services/emailService.js`

---

## Feature Summary

| Category | ✅ Complete | ⚠️ Partial | ❌ Signaling only |
|----------|-----------|-----------|-----------------|
| Auth & Identity | 8 | 0 | 0 |
| User Profile | 5 | 0 | 0 |
| Partner System | 4 | 0 | 0 |
| Study Sessions | 4 | 0 | 0 |
| Video Meetings | 7 | 0 | 1 (recording) |
| Messaging | 5 | 0 | 0 |
| Notes | 4 | 0 | 0 |
| AI Features | 5 | 0 | 0 |
| Notifications | 3 | 0 | 0 |
| Activity & Streaks | 3 | 0 | 0 |
| UI / UX | 8 | 1 (PWA) | 0 |
| Performance | 4 | 0 | 0 |
| Security | 3 | 0 | 0 |
| Email | 1 | 0 | 0 |
| **Total** | **64** | **1** | **1** |
