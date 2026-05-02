# StudyNest — Project Roadmap

> **Context:** StudyNest is a Senior Project for a Software Engineering Bachelor's degree.
> This roadmap covers all remaining work: product completion, infrastructure, academic deliverables, and future expansion.

---

## Status Overview

| Phase | Scope | Status |
|-------|-------|--------|
| **Phase 1** | Complete core pages to enterprise grade | 🔴 In progress |
| **Phase 2** | Email infrastructure + custom domain | 🔴 Not started |
| **Phase 3** | Marketing & social media | 🟡 Instagram live |
| **Phase 4** | Academic deliverables | 🔴 In progress (2/5 chapters) |
| **Phase 5** | Mobile apps (iOS + Android) | ⬜ Future |

---

## Phase 1 — Complete Core Pages (Enterprise Grade)

These three areas need to reach full, polished, production-quality implementation before submission.

---

### 1.1 Messages Page — Enterprise Polish

**Goal:** WhatsApp-level reliability and UX. Every edge case handled.

#### What needs completing

**Message reliability**
- [ ] Optimistic message send (show immediately, reconcile on ACK)
- [ ] Failed message retry UI (red indicator + tap to retry)
- [ ] Message delivery status: `sending` → `sent` → `delivered` → `read`
- [ ] Offline queue — messages queued when socket disconnected, flushed on reconnect

**Conversation list**
- [ ] Real-time unread badge updates without full refetch
- [ ] Search conversations by name or participant
- [ ] Conversation categories (`all` / `general` / `study` / `personal` / `work`) — model already supports this
- [ ] Mute/unmute with confirmation; muted indicator in list
- [ ] Pin conversations to top (up to 3)
- [ ] Archive conversation + archived view
- [ ] Empty state when no conversations

**Chat window**
- [ ] Infinite scroll history (older messages load on scroll-up)
- [ ] Jump-to-latest button when scrolled up
- [ ] Date separators between messages
- [ ] "X unread messages" separator on open
- [ ] Message reactions (emoji) — `meta` field on Message already supports this
- [ ] Edit sent message (within time window, e.g. 5 min)
- [ ] Delete message (for me / for everyone)
- [ ] Reply preview collapse/expand
- [ ] Image lightbox on tap
- [ ] File download button for file-type messages
- [x] Voice message waveform + playback (live canvas waveform during recording, cancel/send controls)
- [ ] Copy message text

**Group conversations**
- [ ] Member list with role indicators (admin badge)
- [ ] Add/remove member with confirmation
- [ ] Group info panel (name, description, avatar, member count, created date)
- [ ] Leave group with confirmation
- [ ] Transfer admin before leaving

**Invite cards** (room / session / note)
- [ ] Accept invite action directly from card (opens room/session/note)
- [ ] Expired invite state (session ended, room closed)

**Blocked users**
- [ ] "You can't message this person" banner when `canSend: false`
- [ ] Reason-specific copy: `not_partners` vs `blocked`

**Files to modify:**
`src/components/pages/Messages.tsx`, `src/hooks/useMessages.ts`, `src/hooks/useRealtimeMessaging.ts`, `backend/controllers/messages.controller.js`, `backend/sockets/chatHandlers.js`

---

### 1.2 Meeting Rooms — Enterprise Grade

**Goal:** Zoom-level stability and feature completeness.

#### What needs completing

**Connection reliability**
- [ ] TURN server fallback (configurable `TURN_SERVER_URL` + `TURN_USERNAME` + `TURN_CREDENTIAL`)
- [ ] ICE restart on connection failure (`RTCPeerConnection.restartIce()`)
- [ ] Connection quality indicator per participant (excellent/good/fair/poor)
- [ ] "Poor connection" toast on degraded quality
- [ ] Reconnect overlay with spinner when reconnecting

**Pre-join flow**
- [ ] Device preview screen before entering room (camera preview + mic test)
- [ ] Choose camera/microphone from device list
- [ ] "Join with mic off" / "Join with camera off" toggles on pre-join
- [ ] Room info shown on pre-join (title, host, participant count)

**In-meeting UI**
- [ ] Participant name label on every video tile
- [ ] Host/co-host crown indicator on tile
- [ ] Muted mic indicator on tile
- [ ] "No camera" avatar fallback when video is off
- [ ] Active speaker highlight (border glow on loudest tile)
- [ ] Pinned tile view (click participant → spotlight them)
- [ ] Grid auto-reflow as participants join/leave (1→2 split, 3→4 grid, 5+→gallery)
- [ ] Fullscreen mode per video tile
- [ ] Raise hand feature (toggle + notification to host)
- [ ] Emoji reactions overlay (thumbs up, clap, etc.)

**Host controls (complete)**
- [ ] Waiting room toggle — participants wait until host admits
- [ ] Lock room — prevent new joins
- [ ] Lower all hands
- [ ] Spotlight a participant for everyone
- [ ] Recording indicator visible to all participants

**Screen share**
- [x] HD screen share (1920×1080, 30fps) with camera kept alive for local preview
- [x] Voice activity indicator (green ring) via AudioContext analyser
- [ ] Annotation overlay on screen share (draw, pointer)
- [ ] Multiple screen shares (first sharer takes primary view)

**Meeting chat**
- [ ] Persistent chat history (messages survive tab switches within session)
- [ ] Unread badge on chat panel toggle button
- [ ] Reactions on meeting chat messages

**Meeting recording (complete implementation)**
- [ ] Client-side `MediaRecorder` capturing composite stream (audio + video)
- [ ] Chunked upload to Cloudinary during recording
- [ ] Recording indicator badge visible to all participants
- [ ] Post-meeting: recording URL stored in `Meeting.recording.fileUrl`
- [ ] Recording playback page (accessible to host + invited participants)

**Post-meeting**
- [ ] Meeting summary page: duration, participants, chat transcript
- [ ] Share meeting summary link

**Files to modify:**
`src/components/meeting/MeetingRoom/`, `src/hooks/useWebRTC.ts`, `backend/sockets/socketHandlers.js`, `backend/controllers/meetings.controller.js`, `backend/services/meetingStateService.js`

---

### 1.3 Notifications — Enterprise Grade

**Goal:** Every notification delivered reliably, every interaction feels instant.

#### What needs completing

**Notification center UI**
- [ ] Full-page notifications view (currently only dropdown exists)
- [ ] Tabs: All / Social / Sessions / Messages / Activity / Security
- [ ] Mark single as read on click/tap
- [ ] Mark all as read button (per tab + global)
- [ ] Delete individual notification
- [ ] Delete all read notifications
- [ ] Empty state per tab with icon + message
- [ ] Infinite scroll for older notifications

**Notification cards (per type)**
- [ ] Partner request card — Accept / Decline inline action
- [ ] Session invitation card — Join / Decline + session time shown
- [ ] Session reminder card — countdown (e.g. "Starts in 28 min") + Join button
- [ ] Note liked/commented card — preview snippet + link to note
- [ ] Streak milestone card — animated badge
- [ ] Security alert card — device name + IP shown; "It was me" / "Not me" actions
- [ ] Room invite card — Join room button (if still active) or "Room ended" state
- [ ] Message notification card — sender avatar + message preview

**Real-time**
- [ ] Notification bell badge auto-increments on new notification (socket already fires `NOTIFICATION_UNREAD_COUNT`)
- [ ] Toast pop-up for high-priority notifications (`severity: critical`) — uses existing `ToastProvider`
- [ ] Toast for regular notifications (subtle bottom-right)
- [ ] Sound option toggle (off by default)

**Notification preferences**
- [ ] Full settings page section: toggle per type (in-app / email / push) per category
- [ ] Quiet hours setting (no notifications between X–Y)
- [ ] Focus mode toggle ("Do not disturb" — model already supports `preferences.focusMode`)

**Push notifications (complete)**
- [ ] Service worker `push` event handler in `public/sw.js`
- [ ] Permission request flow (request on first meaningful action, not on load)
- [ ] `pushService.sendPushNotification()` called from `notificationService.notify()` when `notificationSettings.push = true`
- [ ] Notification click opens correct deep-link URL
- [ ] Handle push while app is foregrounded (suppress OS notification, show toast instead)

**Files to modify:**
`src/components/NotificationsDropdown.tsx`, new `src/components/pages/Notifications.tsx` (full page), `backend/services/notificationService.js`, `backend/services/pushService.js`, `public/sw.js`, `backend/jobs/notificationScheduler.js`

---

## Phase 2 — Email Infrastructure

### 2.1 Custom Domain Emails (`studynest.dev`)

**Current:** Only `studynest.noreply@gmail.com`

**Target setup:**

| Address | Purpose |
|---------|---------|
| `noreply@studynest.dev` | Transactional (OTP, verification, alerts) |
| `support@studynest.dev` | User support requests |
| `bugs@studynest.dev` | Bug reports and crash reports |

#### Setup steps

1. **DNS records** — Add `MX`, `SPF`, `DKIM`, `DMARC` records to `studynest.dev` at your DNS provider
2. **Email provider options** (pick one):
   - **Zoho Mail** (free tier supports custom domain) — easiest for a single person
   - **Google Workspace** — paid but familiar Gmail UI
   - **Resend.com** — developer-focused, excellent deliverability, generous free tier, API-first
   - **Mailgun** / **SendGrid** — transactional only
3. **Update `emailService.js`** — change `EMAIL_FROM` to `StudyNest <noreply@studynest.dev>`
4. **Update env vars** on Render: `EMAIL_FROM`, `EMAIL_USER`, `EMAIL_PASS` (or API key for Resend)
5. **Add contact form** on landing page → routes to `support@studynest.dev`
6. **Add bug report button** in app Settings → sends structured report to `bugs@studynest.dev`

#### Backend env changes

```env
EMAIL_FROM=StudyNest <noreply@studynest.dev>
SUPPORT_EMAIL=support@studynest.dev
BUGS_EMAIL=bugs@studynest.dev
```

#### Recommended: Resend.com

Resend has a free tier (3,000 emails/month), excellent deliverability, React Email templates, and a simple API. Works with custom domains out of the box.

```bash
npm install resend --prefix backend
```

---

### 2.2 In-App Bug Reporting

- [ ] "Report a bug" button in Settings → pre-filled form (description + screenshot upload)
- [ ] Sends structured email to `bugs@studynest.dev` with user ID, browser, OS, current route
- [ ] Auto-attach recent error logs from `ErrorFallback` boundary
- [ ] Confirmation toast: "Bug report sent — thank you!"

---

## Phase 3 — Marketing & Social Media

### Instagram: `@studynest.om`

**Account live.** Content strategy suggestions:

| Content type | Frequency | Ideas |
|-------------|-----------|-------|
| Feature demos | 2×/week | Screen recordings of meetings, notes, AI chat |
| Student tips | 3×/week | "5 study hacks", "How to use the AI assistant" |
| Behind the scenes | 1×/week | Dev progress, new features shipping |
| Testimonials | As available | Screenshots of positive feedback |
| Reels | 2×/week | Short product walkthroughs, study motivation |

**Cross-platform (future):**
- Twitter/X — tech audience, feature announcements
- TikTok — study-with-me content, app tutorials
- LinkedIn — academic/professional angle for university partnerships

**Landing page improvements for SEO:**
- [ ] Add Instagram feed widget or "Follow us" CTA to `Landing.tsx`
- [ ] Add social meta tags (`og:image`, `og:description`, `twitter:card`) — `SEO.tsx` component already exists
- [ ] Submit sitemap (`public/sitemap.xml`) to Google Search Console

---

## Phase 4 — Academic Deliverables (Senior Project)

**Degree:** Software Engineering, Bachelor's  
**Deadline:** End of semester

### 4.1 Documentation — 3 Chapters Remaining

**Completed (2/5):** *(fill in which chapters are done)*

| Chapter | Status | Notes |
|---------|--------|-------|
| Chapter 1 — Introduction | ✅ Done | Problem statement, objectives, scope |
| Chapter 2 — Literature Review | ✅ Done | Related work, comparison |
| Chapter 3 — System Design | 🔴 Remaining | Architecture diagrams, ERD, use cases, DFD |
| Chapter 4 — Implementation | 🔴 Remaining | Tech stack details, key features, code snippets |
| Chapter 5 — Testing & Evaluation | 🔴 Remaining | Test cases, results, user testing, evaluation |

**Chapter 3 — System Design resources available:**
- `ARCHITECTURE.md` → system diagram, auth flow, WebRTC signaling, DB schema
- `CLAUDE-REFERENCE.md §2` → all 20 models with every field (use as ERD source)
- `CLAUDE-REFERENCE.md §1` → all API endpoints (use for API design section)
- `shared/meetingContracts.cjs` → meeting architecture decisions

**Chapter 4 — Implementation resources available:**
- `FEATURES.md` → feature-by-feature breakdown with status
- `CLAUDE.md` → tech stack justification
- Code snippets from: `backend/services/streakService.js` (streak logic), `backend/sockets/socketHandlers.js` (WebRTC), `backend/models/User.js` (data model)

**Chapter 5 — Testing resources available:**
- `backend/tests/` → 7 test files, all passing
- Run `cd backend && npm test` to generate test output for the document

---

### 4.2 Presentation (PowerPoint)

**Suggested slide structure:**

| # | Slide | Content |
|---|-------|---------|
| 1 | Title | StudyNest logo, your name, supervisor, date |
| 2 | Problem | Students struggle to find study partners; existing tools aren't purpose-built |
| 3 | Solution | StudyNest — what it is, core value proposition |
| 4 | Demo (live or video) | Walk through: sign up → find partner → start session → video call → AI chat |
| 5 | System Architecture | Diagram from `ARCHITECTURE.md` (2-service: Vercel + Render) |
| 6 | Key Features | Messages, Meeting Rooms, Notes, AI, Streaks — screenshots |
| 7 | Tech Stack | Frontend / Backend / AI / Infra — icons + names |
| 8 | Database Design | ERD from models in `CLAUDE-REFERENCE.md §2` |
| 9 | Real-time System | Socket.IO + WebRTC diagram from `ARCHITECTURE.md` |
| 10 | AI Integration | Gemini models, endpoints, use cases |
| 11 | Security | JWT, 2FA, bcrypt, rate limiting, Helmet, CSP |
| 12 | Testing | Jest + Supertest results, coverage |
| 13 | Deployment | Vercel + Render + Atlas + Cloudinary diagram |
| 14 | Challenges & Solutions | Top 3 hard problems you solved (e.g. WebRTC mesh, meeting state persistence, streak window logic) |
| 15 | Results & Demo | Live demo or recorded walkthrough |
| 16 | Future Work | Mobile apps, recording, study groups, gamification |
| 17 | Conclusion | What was achieved, what you learned |
| 18 | Q&A | StudyNest logo + studynest.dev |

**Tips:**
- Record a 2-min demo video as backup (meetings + AI chat are impressive visually)
- Include real screenshots of the live production site
- Mention the Instagram (`@studynest.om`) as proof of real-world deployment

---

### 4.3 Project Poster

**Standard A1 / A0 academic poster layout:**

```
┌─────────────────────────────────────────────────────────────┐
│  STUDYNEST                          [Logo]     studynest.dev │
│  A Study Partner Matching & Collaboration Platform           │
│  Your Name | Supervisor: X | Software Engineering, 2026     │
├─────────────┬──────────────────────────┬────────────────────┤
│ PROBLEM &   │     SYSTEM OVERVIEW      │  KEY FEATURES      │
│ MOTIVATION  │                          │                    │
│             │  [Architecture diagram]  │  • Partner Match   │
│ Students    │                          │  • Video Rooms     │
│ lack tools  │  Browser → React SPA     │  • AI Assistant    │
│ to find     │      ↓                   │  • Notes & Collab  │
│ compatible  │  Express API             │  • Streaks         │
│ study       │   ↓    ↓    ↓            │  • Real-time Chat  │
│ partners    │ MongoDB Gemini Cloudinary│                    │
├─────────────┼──────────────────────────┼────────────────────┤
│ TECH STACK  │    SCREENSHOTS / DEMO    │  RESULTS           │
│             │                          │                    │
│ React 18    │  [Meeting room screenshot│  64 features       │
│ Node.js 20  │   or AI chat screenshot] │  7 test suites     │
│ MongoDB     │                          │  100+ API endpoints│
│ Socket.IO   │  [Partner discovery or   │  20 data models    │
│ Gemini AI   │   notes feed screenshot] │  Deployed live     │
│ Cloudinary  │                          │  studynest.dev     │
├─────────────┴──────────────────────────┴────────────────────┤
│  FUTURE WORK: iOS/Android apps · Meeting recording ·        │
│  Study groups · Gamification · Calendar integration         │
│                                    @studynest.om (Instagram)│
└─────────────────────────────────────────────────────────────┘
```

**Tools:** Canva (easiest), Figma, PowerPoint, or Adobe Illustrator  
**Print:** A1 at 150 DPI minimum; matte finish recommended

---

## Phase 5 — Mobile Applications (Future)

### 5.1 iOS App — Apple App Store

**Approach:** React Native (shares types, hooks, and business logic with web)

**Requirements:**
- Apple Developer Program account ($99/year)
- Mac with Xcode for iOS build + signing
- Apple ID with 2FA

**Key implementation areas:**
- [ ] React Native project setup (Expo or bare workflow)
- [ ] Shared: TypeScript types, Zod schemas, API service modules, socket events
- [ ] Native navigation (`react-navigation`)
- [ ] Adapt all screens for mobile (touch targets ≥ 44pt, safe areas)
- [ ] WebRTC via `react-native-webrtc`
- [ ] Push notifications via APNs (`@react-native-firebase/messaging` or Expo Notifications)
- [ ] Biometric login (Face ID / Touch ID)
- [ ] Background audio for meetings (AVAudioSession)
- [ ] App Store screenshots × 6 device sizes
- [ ] Privacy policy page (required by App Store)
- [ ] App Store Connect submission + review (~1–3 days)

**App Store listing:**
- Name: StudyNest
- Category: Education
- Keywords: study partner, study sessions, student collaboration, AI study assistant
- URL: studynest.dev

---

### 5.2 Android App — Google Play Store

**Approach:** Same React Native codebase as iOS

**Requirements:**
- Google Play Console account ($25 one-time)
- Android Studio for build + signing keystore
- SHA-1 fingerprint registered for OAuth

**Key implementation areas:**
- [ ] Android-specific navigation bar handling
- [ ] Push notifications via FCM (`@react-native-firebase/messaging`)
- [ ] Adaptive icon + splash screen
- [ ] Android 13+ notification permission request
- [ ] Background service for meetings (Foreground Service)
- [ ] Play Store screenshots × 4 device sizes + feature graphic
- [ ] Data safety form (required by Play)
- [ ] Play Console submission + review (~1–3 days)

**Play Store listing:**
- Category: Education
- Tags: study, productivity, students
- Content rating: Everyone

---

### 5.3 Shared Codebase Strategy

```
studynest-mobile/
├── src/
│   ├── api/          ← copy from web (same axios client)
│   ├── types/        ← copy from web (same interfaces)
│   ├── hooks/        ← port useSocket, useWebRTC, useMessages, …
│   └── screens/      ← native-specific UI
├── ios/
└── android/
```

The backend API and Socket.IO server serve both web and mobile — no backend changes required.

---

## Technical Debt & Quality

### High Priority

- [ ] OpenAPI/Swagger documentation (`swagger-jsdoc` + `swagger-ui-express` on `/api/docs`)
- [ ] Frontend test suite (React Testing Library + Vitest)
- [ ] CI/CD pipeline (GitHub Actions: lint → test → deploy on merge to main)
- [ ] Error tracking (Sentry — `@sentry/react` + `@sentry/node`)
- [ ] Uptime monitoring (Better Uptime or UptimeRobot on `studynest.dev`)

### Medium Priority

- [ ] Note version history UI (model field `version` already exists)
- [ ] Collaborative note editing (Yjs or Liveblocks)
- [ ] Admin dashboard (user management, content moderation, analytics)
- [ ] Unified search (notes + users + sessions in one query)
- [ ] Calendar integration (Google Calendar sync for sessions)
- [ ] Session replay/summary (export study summary after session ends)

### Lower Priority

- [ ] Study groups (group of 3+ users with shared notes + sessions)
- [ ] Gamification (achievements, XP, leaderboards)
- [ ] RAG for document Q&A (embed uploaded notes → vector search)
- [ ] Meeting transcription (Whisper API or Gemini audio)
- [ ] In-app announcements system

---

## Immediate Next Steps (This Week)

1. **Messages** — implement optimistic sends + failed retry + delivery status
2. **Meetings** — add TURN server config + pre-join device preview
3. **Notifications** — build full-page notifications view + push SW handler
4. **Email** — set up `noreply@studynest.dev` via Resend or Zoho
5. **Documentation** — draft Chapter 3 (System Design) using `ARCHITECTURE.md` as source
6. **Poster** — first draft in Canva using architecture diagram + screenshots

---

## Development Notes

**Before working on any item in this roadmap:**
1. Read `CLAUDE.md` — architecture overview + working instructions
2. Check `CLAUDE-REFERENCE.md` — relevant model fields, endpoints, socket events
3. Follow auth levels: `fullAuth` for mutations, `readAuth` for reads
4. Use `SOCKET_EVENTS.<KEY>` — never raw socket strings
5. Use skeleton components — never spinners
6. Use CSS variables — never hardcoded colours
7. Run `cd backend && npm test` before and after backend changes
