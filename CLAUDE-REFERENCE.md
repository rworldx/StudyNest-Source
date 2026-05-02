# StudyNest — Deep Reference

Full tables for every model, endpoint, socket event, service, hook, and type.
See [CLAUDE.md](CLAUDE.md) for architecture overview and working instructions.

---

## §1 All API Endpoints

### Auth Routes (`/api/auth/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/check-username` | No | Check if username is available |
| GET | `/check-username/:username` | No | GET variant of username check |
| POST | `/check-username-exists` | No | Check if username exists (for forgot-pw) |
| POST | `/signup` | No | Alias → `/onboarding/initiate` |
| POST | `/register` | No | Alias → signup |
| POST | `/login` | No | Login with username/email + password. Returns `GOOGLE_ACCOUNT` error if user registered via Google and has no password |
| POST | `/refresh` | No | Exchange refresh token for new access token |
| POST | `/logout` | No | Invalidate refresh token |
| GET | `/me` | authenticate | Get current authenticated user |
| POST | `/google` | No | Google OAuth sign-in or sign-up |
| POST | `/forgot-password` | No | Request OTP via email/phone for pw reset |
| POST | `/verify-otp` | No | Verify OTP during forgot-password flow |
| POST | `/reset-password` | No | Reset password with OTP |
| POST | `/change-password` | authenticate | Change password (requires current password) |
| POST | `/send-email-verification` | authenticate | Send email verification OTP |
| POST | `/verify-email` | authenticate | Verify email with OTP |
| POST | `/send-phone-verification` | authenticate | Send phone verification OTP |
| POST | `/verify-phone` | authenticate | Verify phone with OTP |
| POST | `/request-email-change` | authenticate | Request email change (password required) |
| POST | `/confirm-email-change` | authenticate | Confirm email change with OTP |
| POST | `/request-phone-change` | authenticate | Request phone change (password required) |
| POST | `/confirm-phone-change` | authenticate | Confirm phone change with OTP |
| DELETE | `/account` | authenticate | Soft-delete user account |
| POST | `/2fa/enable/request` | authenticate | Request 2FA setup OTP |
| POST | `/2fa/enable/verify` | authenticate | Verify + activate 2FA |
| POST | `/2fa/disable` | authenticate | Disable 2FA |
| POST | `/2fa/login/verify` | No | Verify 2FA OTP during login |
| POST | `/2fa/login/request` | No | Re-request 2FA OTP during login |
| GET | `/sessions` | authenticate | Get all login sessions |
| DELETE | `/sessions/others` | authenticate | Terminate all other sessions |
| DELETE | `/sessions/:id` | authenticate | Terminate specific session |
| PATCH | `/sessions/:id/trust` | authenticate | Toggle trusted device for session |

### User Routes (`/api/users/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/profile/:id` | authenticate | Get user profile by ID (cached 30min) |
| PUT | `/profile` | authenticate | Update own profile |
| POST | `/upload-avatar` | authenticate | Upload profile image to Cloudinary |
| GET | `/me/profile-summary` | authenticate | AI-ready profile summary |
| GET | `/me/ai-details` | authenticate | Extended details for AI context |
| GET | `/search` | authenticate | Search users (cached 5min) |
| GET | `/stats` | authenticate | Get user stats (cached 10min) |
| POST | `/study-hours/reset` | authenticate | Reset study hours to 0 |
| POST | `/streak/tick` | authenticate | Add study minutes + update streak |
| GET | `/streak/check` | authenticate | Check/reset expired streak |
| GET | `/weekly-activity` | authenticate | Get weekly study activity chart |
| POST | `/weekly-activity/reset` | authenticate | Reset weekly activity |
| PUT | `/preferences` | authenticate | Update notification/privacy preferences |
| PUT | `/preferences/focus-mode` | authenticate | Toggle focus mode (mutes all messages) |
| PUT | `/preferences/messaging` | authenticate | Update messaging preferences |
| PUT | `/online-status` | authenticate | Update online visibility |
| GET | `/blocked` | authenticate | Get blocked users list |
| DELETE | `/account` | authenticate | Deactivate account |
| GET | `/activity/likes` | authenticate | Get notes liked by user |
| GET | `/activity/comments` | authenticate | Get user's comments |

### Partner Routes (`/api/partners/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/request` | fullAuth | Send partner request |
| POST | `/request/cancel` | fullAuth | Cancel sent partner request |
| GET | `/requests` | readAuth | Get incoming/outgoing requests |
| PUT | `/request/:id` | fullAuth | Accept or reject request |
| GET | `/my-partners` | readAuth | List accepted partners (cached 10min) |
| DELETE | `/:partnerId` | fullAuth | Remove partner relationship |
| GET | `/suggestions` | readAuth | Get partner suggestions |
| GET | `/discover` | readAuth | Discover users with filters (cached 5min) |
| POST | `/block` | fullAuth | Block a user |
| POST | `/unblock` | fullAuth | Unblock a user |
| POST | `/report` | fullAuth | Report a user |

### Session Routes (`/api/sessions/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/my-activity` | readAuth | Get study activity stats |
| POST | `/weekly-goal` | fullAuth | Set weekly study goal (hours) |
| POST | `/` | fullAuth | Create study session |
| GET | `/` | readAuth | List sessions (versioned cache 5min) |
| GET | `/:id/preview` | No | Public session preview |
| GET | `/:id` | readAuth | Get session by ID |
| DELETE | `/:id` | fullAuth | Delete session |
| POST | `/:id/join` | fullAuth | Join session |
| POST | `/:id/leave` | fullAuth | Leave session |
| POST | `/:id/start` | fullAuth | Start session |
| POST | `/:id/end` | fullAuth | End session |
| POST | `/:id/cancel` | fullAuth | Cancel session |
| PUT | `/:id` | fullAuth | Edit session |

### Conversation / Message Routes (`/api/conversations/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| PUT | `/mark-all-read` | fullAuth | Mark all conversations as read |
| PUT | `/archive-all` | fullAuth | Archive all conversations |
| GET | `/with-settings` | readAuth | Get conversations with per-user settings |
| PUT | `/messages/:id/read` | fullAuth | Mark single message as read |
| GET | `/archived` | readAuth | Get archived conversations |
| GET | `/` | readAuth | List conversations |
| POST | `/` | fullAuth | Create direct or group conversation |
| GET | `/:id` | readAuth | Get conversation details |
| PUT | `/:id` | fullAuth | Update conversation (name, desc, avatar) |
| DELETE | `/:id` | fullAuth | Delete conversation |
| GET | `/:id/messages` | readAuth | Get messages (paginated) |
| POST | `/:id/messages` | fullAuth | Send message (text / file / system invite) |
| GET | `/:id/status` | readAuth | Get send status (blocked / not_partners) |
| POST | `/:id/members` | fullAuth | Add members to group |
| DELETE | `/:id/members/:userId` | fullAuth | Remove member from group |
| PUT | `/:id/members/:userId/admin` | fullAuth | Toggle admin status |
| POST | `/:id/leave` | fullAuth | Leave group conversation |
| PUT | `/:id/settings` | fullAuth | Per-user settings (archive/pin/mute/category/hidden) |
| POST | `/upload-avatar` | fullAuth | Upload group avatar |
| POST | `/:id/upload-media` | fullAuth | Upload media for message |

### Notes Routes (`/api/notes/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/feed` | readAuth | Community notes feed |
| GET | `/` | readAuth | List notes (type=accessible/public/mine, cached) |
| POST | `/` | fullAuth | Create note |
| GET | `/:id/preview` | No | Public note preview |
| GET | `/:id` | readAuth | Get note (cached 30min) |
| PUT | `/:id` | fullAuth | Update note |
| DELETE | `/:id` | fullAuth | Delete note |
| POST | `/:id/view` | readAuth | Record note view |
| POST | `/:id/save` | fullAuth | Bookmark note |
| DELETE | `/:id/save` | fullAuth | Remove bookmark |
| GET | `/saved/list` | readAuth | Get bookmarked notes |
| POST | `/:id/like` | fullAuth | Toggle like |
| GET | `/:id/likes` | readAuth | Get note likes |
| POST | `/upload-attachment` | fullAuth | Upload file attachment (max 100MB) |
| GET | `/:id/comments` | readAuth | Get note comments |
| POST | `/:id/comments` | fullAuth | Add comment |

### Comments Routes (`/api/comments/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| PUT | `/:id/like` | fullAuth | Toggle like on comment |
| POST | `/:id/reply` | fullAuth | Reply to comment |
| POST | `/:id/replies` | fullAuth | Alias for reply |

### AI Routes (`/api/ai/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/debug-status` | No | AI config debug info |
| GET | `/test-gemini` | authenticate | Test Gemini connection |
| POST | `/chat` | authenticate | Chat with Gemini AI |
| POST | `/generate-title` | authenticate | Generate note/session title |
| POST | `/study-plan` | authenticate | Generate study plan |
| POST | `/analyze-file` | authenticate | Analyze uploaded file with AI |
| POST | `/calculate-match` | authenticate | Calculate user compatibility % |
| POST | `/voice-to-text` | authenticate | Transcribe audio to text |
| POST | `/ask-question` | authenticate | Ask a specific question |

### Notification Routes (`/api/notifications/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | authenticate | List notifications (paginated, filterable) |
| GET | `/counts` | authenticate | Category counts (social/sessions/messages/activity/security) |
| GET | `/unread-count` | authenticate | Unread notification count |
| GET | `/preview` | authenticate | Latest N notifications for dropdown |
| PATCH | `/:id/read` | authenticate | Mark single notification as read |
| PATCH | `/read-all` | authenticate | Mark all as read |
| DELETE | `/:id` | authenticate | Soft-delete notification |
| DELETE | `/` | authenticate | Delete all read notifications |
| GET | `/settings` | authenticate | Get notification preferences |
| PATCH | `/settings` | authenticate | Update notification preferences |
| POST | `/test` | authenticate | Create test notification (dev only) |

### Meeting Routes (`/api/meetings/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/instant` | authenticate | Create instant meeting (atomic: meeting + invite msg) |
| POST | `/create` | authenticate | Create scheduled meeting |
| GET | `/my-meetings` | authenticate | List user's meetings |
| GET | `/:roomId/join` | authenticate | Join meeting by roomId |
| POST | `/:roomId/leave` | authenticate | Leave meeting |
| POST | `/:roomId/mute` | authenticate | Mute participant (host action) |
| POST | `/:roomId/remove` | authenticate | Remove participant |
| POST | `/:roomId/promote` | authenticate | Promote participant role |
| POST | `/:roomId/end` | authenticate | End meeting |
| GET | `/:id/access` | authenticate | Check room access permission |
| GET | `/:id` | authenticate | Get meeting details |

### Phone Routes (`/api/phone/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/request` | authenticate | Request phone number change OTP |
| POST | `/verify` | authenticate | Verify phone OTP |
| DELETE | `/remove` | authenticate | Remove phone number |
| GET | `/status` | authenticate | Get phone verification status |

### Push Token Routes (`/api/push-tokens/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/` | authenticate | Register push token (`platform`, `token`, `deviceId?`) |
| DELETE | `/` | authenticate | Unregister push token |

### Onboarding Routes (`/api/onboarding/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/initiate` | No | Start registration → PendingRegistration + onboarding token |
| POST | `/google/initiate` | No | Start Google registration flow |
| PATCH | `/step/:n` | onboardingAuth | Save onboarding step data (1=identity, 2=matching, 3=profile) |
| POST | `/complete` | onboardingAuth | Complete onboarding → create User + full JWT |
| GET | `/status` | onboardingAuth | Get current onboarding progress |
| POST | `/check-username` | onboardingAuth | Check username availability during onboarding |

### Diagnostics Routes (`/api/diagnostics/`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/qa` | `QA_ADMIN_TOKEN` header | Server diagnostics (DB, AI config, rate limits) |

### Health Endpoints (no auth)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health/startup` | Always 200 if server is up |
| GET | `/health/ready` | 200 if MongoDB + Redis healthy, 503 otherwise |

---

## §2 Database Models

### User

| Field | Type | Notes |
|-------|------|-------|
| `email` | String | Required, unique (partial: active only), lowercase |
| `googleId` | String | Sparse unique, hidden (`select: false`) |
| `authProvider` | String | `'local'` \| `'google'` |
| `password` | String | bcrypt hash, hidden; required unless Google auth |
| `username` | String | Required, 3–30 chars, `[a-zA-Z0-9_.]`, unique (partial) |
| `nickname` | String | Optional, max 50 chars |
| `phoneNumber` | String | International format `+XXX XXXXXXXXX` |
| `pendingPhoneNumber` | String | Temp during phone verification |
| `countryCode` | String | 2-char uppercase |
| `bio` | String | Max 500 chars |
| `isOnline` | Boolean | Updated by socket connect/disconnect |
| `isDeleted` | Boolean | Soft delete flag |
| `deletedAt` | Date | Soft delete timestamp |
| `status` | String | `'active'` \| `'suspended'` \| `'banned'` |
| `suspension` | Object | `{ until, reason, by }` |
| `banHistory` | Array | Hidden; `[{ type, reason, duration, date, by }]` |
| `profileImage` | String | Cloudinary URL (base64 rejected by validator) |
| `profileImagePublicId` | String | For Cloudinary deletion |
| `dateOfBirth` | Date | Must be ≥ 13 years old |
| `institution` | String | Max 100 chars |
| `university` | String | Max 100 chars (legacy compat) |
| `subjects` | [String] | Study subjects array |
| `major` | String | Max 100 chars |
| `department` | String | Max 100 chars |
| `academicYear` | String | Max 50 chars |
| `expectedGraduation` | Date | - |
| `experiences` | String | Max 2000 chars |
| `interests` | [String] | Each max 100 chars |
| `level` | String | `'beginner'` \| `'intermediate'` \| `'advanced'` |
| `learningStyle` | String | `'visual'` \| `'auditory'` \| `'kinesthetic'` \| `'reading'` |
| `studyStyle` | String | Same enum (legacy duplicate) |
| `language` | String | `'en'` \| `'ar'` |
| `location.country` | String | Max 50 |
| `location.city` | String | Max 50 |
| `country` | String | Top-level duplicate for filtering |
| `timezone` | String | Default `'UTC'` |
| `availableTimes` | Array | `[{ day, startTime, endTime }]` |
| `preferences.darkMode` | Boolean | - |
| `preferences.notifications` | Object | `{ messages, sessions, partnerRequests }` booleans |
| `preferences.privacy` | Object | `{ profileVisibility, showOnlineStatus, showEmail, showPhone, showStudyActivity }` |
| `preferences.focusMode` | Boolean | Mutes all message notifications globally |
| `preferences.messaging` | Object | `{ sortBy, filterCategory, compactSidebar, enterToSend }` |
| `isPrivate` | Boolean | Private account mode |
| `stats.totalStudyHours` | Number | - |
| `stats.totalStudyMinutes` | Number | - |
| `stats.currentStreak` | Number | Current daily streak |
| `stats.longestStreak` | Number | All-time max streak |
| `stats.totalStudyDays` | Number | - |
| `stats.joinedSessions` | Number | - |
| `stats.notesShared` | Number | - |
| `stats.rollingStudyMinutes` | Number | Rolling window minutes |
| `stats.currentWindowStartAt` | Date | Start of current 24h streak window |
| `stats.qualifiedCurrentWindow` | Boolean | Has hit 30-min goal this cycle |
| `stats.lastQualifiedAt` | Date | When last qualified |
| `stats.streakExpiresAt` | Date | When current streak expires |
| `stats.currentCycleMinutes` | Number | Minutes in current 24h cycle |
| `notificationSettings` | Object | Per-category booleans: `inApp`, `email`, `push` + type flags |
| `isOnboarded` | Boolean | Whether onboarding is complete |
| `isActive` | Boolean | Account active flag |
| `blockedUsers` | Array | Hidden; `[{ user: ObjectId, createdAt }]` |
| `lastSeen` | Date | Updated on every authenticated request |
| `lastLogin` | Date | - |
| `refreshTokens` | Array | Hidden; max 5 entries `[{ token, createdAt }]` |
| `isEmailVerified` | Boolean | - |
| `isPhoneVerified` | Boolean | - |
| `twoFactorSecret` | String | Hidden; TOTP app secret |
| `twoFactorEnabled` | Boolean | - |
| `twoFactorMethod` | String | `'none'` \| `'email'` \| `'app'` \| `'sms'` |
| `twoFactorBackupCodes` | [String] | - |
| `twoFactorEnabledAt` | Date | - |
| `trustedDevices` | Array | Hidden; `[{ deviceId, expiresAt, addedAt }]` |
| `loginAttempts` | Number | Hidden; for lockout |
| `lockUntil` | Date | Hidden; lockout expiry |
| Virtual `age` | Number | Computed from `dateOfBirth` |

**Methods:** `comparePassword()`, `updateLastSeen()`, `addRefreshToken()`, `removeRefreshToken()`, `clearRefreshTokens()`  
**Statics:** `findActiveUsers()`, `searchUsers(filters, currentUserId)`  
**Indexes:** text `{username, nickname, bio, institution}`, partial unique `email` + `username` (active only), `lastSeen`, `isDeleted`, `status`

---

### Note

| Field | Type | Notes |
|-------|------|-------|
| `title` | String | Required, max 200 |
| `content` | String | Required, max 50,000 |
| `author` | ObjectId → User | Required |
| `authorDeleted` | Boolean | Set when author is soft-deleted |
| `authorSnapshot` | Object | `{ nickname, profileImage }` preserved after deletion |
| `subject` | String | Required; enum of 23 subjects |
| `tags` | [String] | Each max 30 chars |
| `visibility` | String | `'public'` \| `'partners'` \| `'only_me'` \| `'specific'` \| `'private'` (→ only_me) |
| `allowedUserIds` | [ObjectId] | For `specific` visibility |
| `attachments` | Array | `[{ name, url, type, size, uploadedAt }]` max 1 GB each |
| `version` | Number | Increments on update |
| `isPublished` | Boolean | Default true |
| `publishedAt` | Date | - |
| `lastModified` | Date | Auto-updated on save |
| `contentType` | String | `'markdown'` \| `'html'` \| `'text'` |
| `likeCount` | Number | Denormalized counter |
| `viewCount` | Number | Denormalized counter |
| `attachmentCount` | Number | Denormalized counter |
| `isDeleted` | Boolean | Soft delete |
| `deletedAt` | Date | - |

**Methods:** `addLike(userId)`, `removeLike(userId)`, `isLikedByUser(userId)`  
**Statics:** `findPublicNotes()`, `findUserNotes()`, `findAccessibleNotes()`, `getTrendingNotes(days, limit)`  
**Trending score:** `(recentLikes × 3) + recentViews`

---

### Session

| Field | Type | Notes |
|-------|------|-------|
| `title` | String | Required, max 100 |
| `description` | String | Max 500 |
| `creator` | ObjectId → User | Required |
| `type` | String | `'public'` \| `'partners'` \| `'specific'` \| `'private'` (→ specific) |
| `allowedUserIds` | [ObjectId] | For `specific` type |
| `subject` | String | Required, max 100 |
| `scheduledFor` | Date | Required |
| `durationMinutes` | Number | Required, 5–480 |
| `maxParticipants` | Number | Default 50, range 2–50 |
| `participants` | Array | `[{ user, joinedAt, leftAt, studyTime }]` |
| `isActive` | Boolean | Whether session is live |
| `isCompleted` | Boolean | Whether session ended |
| `roomId` | String | Unique, auto-generated `room_<id>_<ts>` |
| `isCancelled` | Boolean | - |
| `cancelledAt` | Date | - |
| `isDeleted` | Boolean | Soft delete |
| `deletedAt` | Date | - |

**Virtuals:** `endTime`, `currentParticipants`, `availableSpots`, `status` (calculated)  
**Methods:** `addParticipant()`, `removeParticipant()`, `startSession()`, `endSession()`  
**Statics:** `findPublicSessions()`, `findUserSessions()`

---

### Meeting

| Field | Type | Notes |
|-------|------|-------|
| `type` | String | `'session'` \| `'instant'` |
| `title` | String | Required for session type |
| `description` | String | Max 500 |
| `roomId` | String | Unique, auto-generated |
| `hostId` | ObjectId → User | Required |
| `hostUsername` | String | Required |
| `participants` | Array | `[{ userId, username, role, joinedAt, leftAt, mediaState, permissions }]` |
| `settings` | Object | `{ isLocked, waitingRoomEnabled, allowChat, allowScreenShare, allowReactions, recordingEnabled, maxParticipants, requireApproval, autoMuteOnJoin, allowPrivateChat }` |
| `status` | String | `'scheduled'` \| `'active'` \| `'ended'` \| `'cancelled'` |
| `scheduledFor` | Date | - |
| `startedAt` | Date | - |
| `endedAt` | Date | - |
| `duration` | Number | Minutes, auto-calculated on end |
| `recording` | Object | `{ isEnabled, startedAt, endedAt, fileUrl, fileSize }` |
| `analytics` | Object | `{ totalParticipants, maxConcurrentParticipants, totalMessages, averageQuality, networkIssues }` |
| `conversationId` | ObjectId → Conversation | Links instant meeting to its chat |
| `isPublic` | Boolean | - |
| `password` | String | Hidden |

**Participant roles:** `'host'` \| `'co-host'` \| `'participant'` \| `'viewer'`  
**Methods:** `addParticipant()`, `removeParticipant()`, `updateParticipantRole()`, `updateParticipantMediaState()`, `startMeeting()`, `endMeeting()`, `autoPromoteHost()`  
**Statics:** `findByRoomId()`, `findActiveByUser()`, `getUserMeetingHistory()`, `cleanupOldMeetings()`, `isParticipant()`

---

### Message

| Field | Type | Notes |
|-------|------|-------|
| `conversation` | ObjectId → Conversation | Required |
| `sender` | ObjectId → User | Required unless type `'system'` |
| `content` | String | Required if type `'text'`, max 2000 |
| `type` | String | `'text'` \| `'image'` \| `'file'` \| `'voice'` \| `'system'` |
| `fileUrl` | String | Required for image/file/voice |
| `fileName` | String | Required for file type |
| `fileSize` | Number | Max 10 MB for image/file/voice |
| `isRead` | Boolean | - |
| `readAt` | Date | - |
| `readBy` | Array | `[{ user, readAt }]` |
| `isEdited` | Boolean | - |
| `editedAt` | Date | - |
| `replyTo` | ObjectId → Message | Thread reply reference |
| `subtype` | String | `'invite'` for rich invite messages |
| `meta.kind` | String | `'note'` \| `'session'` \| `'room'` — required for invites |
| `meta.entityId` | String | Entity ID for invite |
| `meta.title` | String | Display title for invite |
| `meta.previewSubject` | String | Optional preview |
| `meta.previewSnippet` | String | Optional preview |
| `meta.previewHost` | String | Optional preview |
| `meta.durationMs` | Number | Voice message duration in milliseconds |
| `meta.mime` | String | Voice/file MIME type |
| `meta.mimeType` | String | File MIME type |
| `meta.fileName` | String | Original file name |
| `meta.fileSize` | Number | File size in bytes |

**Methods:** `markAsRead(userId)`, `isReadByUser(userId)`  
**Statics:** `getConversationMessages()`, `markAllAsRead()`, `getUnreadCount()`, `deleteOldMessages()`

---

### Conversation

| Field | Type | Notes |
|-------|------|-------|
| `participants` | [ObjectId → User] | Required; 2 for direct, ≥3 for group |
| `type` | String | `'direct'` \| `'group'` |
| `createdBy` | ObjectId → User | - |
| `admins` | [ObjectId → User] | Group admins |
| `name` | String | Required for group, max 100 |
| `description` | String | Max 500 |
| `avatarUrl` | String | - |
| `lastMessage` | ObjectId → Message | - |
| `lastActivity` | Date | - |
| `isActive` | Boolean | - |
| `userSettings` | Array | Per-user: `[{ user, isArchived, isPinned, isMuted, category, isHidden }]` |
| `directKey` | String | Sparse unique `"id1:id2"` sorted — prevents duplicate DMs |

**Methods:** `updateLastActivity()`, `addParticipant()`, `removeParticipant()`, `isAdmin()`, `getUserSettings()`, `updateUserSettings()`  
**Statics:** `findOrCreateDirectConversation()` (atomic upsert), `findUserConversations()`, `isParticipant()`, `findUserConversationsWithSettings()`, `findArchivedConversations()`, `createGroupConversation()`

---

### Comment

| Field | Type | Notes |
|-------|------|-------|
| `note` | ObjectId → Note | Required, indexed |
| `author` | ObjectId → User | Required |
| `content` | String | Required, max 5000 |
| `likes` | Array | `[{ user, likedAt }]` (embedded, no _id) |
| `replies` | Array | `[{ author, content, likes, createdAt }]` (embedded) |
| `parentCommentId` | ObjectId → Comment | Optional, for nested replies |

**Virtual:** `likeCount` | **Methods:** `toggleLike(userId)`

---

### Notification

| Field | Type | Notes |
|-------|------|-------|
| `recipient` | ObjectId → User | Required |
| `sender` | ObjectId → User | Optional (null = system) |
| `type` | String | 25+ enum values (see list below) |
| `title` | String | Required, max 100 |
| `message` | String | Required, max 500 |
| `data` | Object | `{ partnerId, sessionId, noteId, conversationId, messageId, url, actionRequired, priority }` |
| `severity` | String | `'info'` \| `'warning'` \| `'critical'` |
| `entityType` | String | - |
| `entityId` | ObjectId | - |
| `isRead` | Boolean | - |
| `readAt` | Date | - |
| `isDeleted` | Boolean | Soft delete |
| `scheduledFor` | Date | For scheduled notifications |
| `isSent` | Boolean | - |
| `pushSent` | Boolean | - |
| `uniqueKey` | String | Sparse unique — prevents duplicate notifications |

**Notification types:** `partner_request`, `partner_accepted`, `partner_rejected`, `session_invitation`, `session_started`, `session_reminder`, `session_cancelled`, `message_received`, `note_liked`, `note_commented`, `goal_achieved`, `streak_milestone`, `weekly_summary`, `system_announcement`, `security_alert`, `security_new_device_login`, `login_recorded`, `room_join`, `activity_streak`, `streak_lost`, `streak_expiry_warning`, `comment_reply`

**Statics:** `createNotification()`, `getUserNotifications()`, `getUnreadCount()`, `markAllAsRead()`, `deleteOldNotifications()`, `createPartnerRequestNotification()`, `createSessionReminderNotification()`, `createMessageNotification()`, `processScheduledNotifications()`, `getCategoryCounts()`

---

### PartnerRequest

| Field | Type | Notes |
|-------|------|-------|
| `sender` | ObjectId → User | Required |
| `receiver` | ObjectId → User | Required |
| `status` | String | `'pending'` \| `'accepted'` \| `'rejected'` |
| `message` | String | Optional, max 500 |
| `matchPercentage` | Number | 0–100 |
| `respondedAt` | Date | Auto-set on status change |

**Statics:** `findPartners(userId)`, `arePartners(userId1, userId2)`, `getPendingRequests(userId, type)`  
Compound unique index on `{sender, receiver}` — prevents duplicate requests.

---

### AIConversation

| Field | Type | Notes |
|-------|------|-------|
| `user` | ObjectId → User | Required |
| `conversationId` | String | Required, indexed |
| `role` | String | `'user'` \| `'assistant'` |
| `userMessage` | String | - |
| `aiResponse` | String | - |
| `content` | String | Required |
| `hasFile` | Boolean | - |
| `tokenUsage` | Object | `{ promptTokens, completionTokens, totalTokens }` |
| `model` | String | LLM model used |
| `latencyMs` | Number | Performance tracking |
| `context` | Array | `[{ role, content }]` — conversation history |

---

### WeeklyActivity

| Field | Type | Notes |
|-------|------|-------|
| `user` | ObjectId → User | Required |
| `year` | Number | 2020–3000 |
| `weekNumber` | Number | 1–53 |
| `dailyStudyMinutes` | [Number] | 7-element array `[Mon..Sun]` |
| `totalStudyMinutes` | Number | Auto-computed |
| `totalSessions` | Number | Auto-computed |
| `streakDays` | Number | Auto-computed |
| `weeklyGoalMinutes` | Number | - |
| `goalAchieved` | Boolean | Auto-computed |
| `sessions` | Array | `[{ sessionId, date, dayOfWeek, studyMinutes, subject }]` |

Compound unique index on `{user, year, weekNumber}`.

---

### LoginSession

| Field | Type | Notes |
|-------|------|-------|
| `userId` | ObjectId → User | Required |
| `deviceId` | String | Required; client-generated persistent ID |
| `ipAddress` | String | Required |
| `userAgent` | String | Required |
| `location` | Object | `{ country, city, region, timezone, latitude, longitude }` |
| `device` | Object | `{ deviceType, os, browser, deviceName }` |
| `isTrusted` | Boolean | Trusted device bypasses 2FA |
| `isCurrent` | Boolean | Is this the current session |
| `lastActiveAt` | Date | Throttled update via `loginActivityService` |
| `isActive` | Boolean | Can be terminated |
| `expiresAt` | Date | TTL index — auto-deleted |

---

### PendingRegistration

| Field | Type | Notes |
|-------|------|-------|
| `email` | String | Required, unique |
| `provider` | String | `'password'` \| `'google'` |
| `passwordHash` | String | Required if password provider |
| `googleSub` | String | Required if google provider |
| `googleProfile` | Object | `{ name, picture }` |
| `emailVerified` | Boolean | - |
| `draft` | Object | All onboarding step data |
| `completedSteps` | [Number] | Which steps have been saved |
| `expiresAt` | Date | TTL 24h — auto-deleted |

---

### VerificationToken

| Field | Type | Notes |
|-------|------|-------|
| `user` | ObjectId → User | Required |
| `token` | String | bcrypt-hashed before save |
| `type` | String | `'forgot-password'` \| `'email-verification'` \| `'phone-verification'` \| `'email-change'` \| `'phone-change'` \| `'2fa'` |
| `contact` | String | Email or phone used |
| `expiresAt` | Date | TTL 10 minutes |
| `attempts` | Number | Rate-limit OTP retries |

**Methods:** `compareToken(candidateToken)`

---

### Compact Models

| Model | Key Fields |
|-------|-----------|
| `Bookmark` | `{ user: ObjectId, note: ObjectId, createdAt }` — unique compound index |
| `NoteLike` | `{ note: ObjectId, user: ObjectId, likedAt }` — unique compound index |
| `NoteView` | `{ note: ObjectId, viewer: ObjectId, viewedAt }` — unique compound index |
| `Report` | `{ reporter, targetUser, reason: enum, details, status: 'pending'/'reviewed'/'dismissed' }` |
| `Room` | `{ conversation: ObjectId, type: 'direct'/'group'/'public', createdBy, participants, isActive, lastActivityAt }` |
| `PushToken` | `{ userId, platform: 'ios'/'android'/'web', token (unique), deviceId, lastSeenAt, revokedAt }` |

---

## §3 All Socket Events

Event names from `shared/socketEvents.cjs`. Never use raw strings.

### Notes Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `new_note` | server → client | note object |
| `note_updated` | server → client | updated note |
| `note_deleted` | server → client | `{ noteId }` |
| `note_liked` | server → client | `{ noteId, userId }` |
| `new_comment` | server → client | comment object |

### Study Session Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `session_created` | server → client | session object |
| `session_started` | server → client | `{ sessionId }` |
| `session_ended` | server → client | `{ sessionId }` |
| `participant_joined_session` | server → client | `{ user, sessionId }` |
| `participant_left_session` | server → client | `{ userId, sessionId }` |
| `join_session` | client → server | `{ sessionId }` |
| `leave_session` | client → server | `{ sessionId }` |

### Chat Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `new_message` | server → client | `{ message, conversationId }` |
| `message:new` | server → client | alias |
| `message_read` | server → client | `{ messageId, readBy, readAt, conversationId }` |
| `conversation_created` | server → client | conversation object |
| `conversation_updated` | server → client | updated conversation |
| `conversation_read` | server → client | `{ conversationId, readBy, readAt }` |
| `chat:updated` | server → client | `{ conversationId, lastMessage, timestamp }` |
| `join_conversation` | client → server | `{ conversationId }` |
| `chat:join` | client → server | alias |
| `leave_conversation` | client → server | `{ conversationId }` |
| `send_message` | client → server | `{ conversationId, content, type, replyTo? }` |
| `mark_message_read` | client → server | `{ messageId }` |
| `mark_conversation_read` | client → server | `{ conversationId }` |
| `typing_start` | client → server | `{ conversationId }` |
| `typing_stop` | client → server | `{ conversationId }` |
| `user_typing` | server → client | `{ userId, username, conversationId }` |
| `user_stopped_typing` | server → client | `{ userId, conversationId }` |

### Partner Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `new_partner_request` | server → client | request object |
| `partner_request_accepted` | server → client | - |
| `partner_request_update` | server → client | request object |
| `partnership_removed` | server → client | - |
| `relationship_updated` | server → client | - |
| `partner_request_sent` | client → server | `{ receiverId, request }` |
| `partner_request_responded` | client → server | `{ senderId, request }` |

### Presence Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `user_online` | server → client | user info |
| `user_offline` | server → client | user info |
| `self_presence_update` | server → client | `{ isOnline }` |
| `online_users` | server → client | array of active users |
| `update_active_status` | client → server | `{ showOnlineStatus }` |
| `partner_status_change` | server → client | `{ userId, status, timestamp }` |
| `profile_updated` | server → client | - |

### Notification Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `notification_new` | server → client | notification object |
| `notifications:new` | server → client | alias |
| `notification:unread_count` | server → client | `{ count }` |
| `notifications_updated` | server → client | - |

### Meeting / Video Call Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `join_meeting` | client → server | `{ meetingId, entityType? }` |
| `leave_meeting` | client → server | `{ meetingId? }` |
| `end_meeting` | client → server | `{ meetingId }` |
| `meeting_state` | server → client | `{ meetingId, role, hostId, meetingType, participants, shouldOffer }` |
| `participant_joined` | server → client | `{ user, role, meetingId, shouldOffer: true }` |
| `participant_left` | server → client | `{ userId, meetingId, reason? }` |
| `participant_offline` | server → client | `{ userId }` |
| `meeting_ended` | server → client | `{ reason, meetingId }` |
| `meeting_ended_by_host` | server → client | `{ meetingId }` |
| `audio_toggle` | client → server | `{ meetingId?, isAudioOn }` |
| `video_toggle` | client → server | `{ meetingId?, isVideoOn }` |
| `screen_share_stop` | client → server | `{ meetingId }` |
| `media_state_change` | client → server | `{ meetingId?, mediaState }` |
| `participant_audio_changed` | server → client | `{ userId, isAudioOn, meetingId }` |
| `participant_video_changed` | server → client | `{ userId, isVideoOn, meetingId }` |
| `participant_screen_share_started` | server → client | `{ userId, meetingId }` |
| `participant_screen_share_ended` | server → client | `{ userId, meetingId }` |
| `participant_updated` | server → client | `{ userId, role }` |
| `meeting_state_sync` | server → client | full state push |
| `update_role` | client → server | `{ meetingId, targetUserId, newRole }` |
| `host_action` | client → server | `{ meetingId, action, targetUserId, payload? }` |
| `force_mute` | server → client | `{ meetingId }` |
| `all_participants_muted` | server → client | `{ meetingId }` |
| `host_changed` | server → client | `{ newHostId }` |
| `you_are_host` | server → client | `{ meetingId }` |
| `role_updated` | server → client | `{ role, meetingId }` |
| `participant_promoted` | server → client | `{ userId, role, meetingId }` |
| `participant_removed` | server → client | `{ userId, meetingId }` |
| `removed_from_meeting` | server → client | `{ meetingId }` |
| `participant_heartbeat` | client → server | `{ meetingId? }` |
| `participant_connection_state` | server → client | `{ userId, connectionState, meetingId }` |
| `start_recording` | client → server | `{ meetingId }` |
| `stop_recording` | client → server | `{ meetingId }` |
| `recording_started` | server → client | `{ meetingId, startedBy }` |
| `recording_stopped` | server → client | `{ meetingId, duration }` |
| `room_created` | server → client | `{ meetingId, roomId, title, createdBy, conversationId }` |
| `room_invite_notification` | server → client | notification about room invite |
| `join_meeting_chat` | client → server | - |
| `meeting_chat_send_message` | client → server | `{ meetingId?, message, type? }` |
| `meeting_chat_message` | server → client | `{ message, meetingId }` |
| `meeting_chat_typing_start` | client → server | - |
| `meeting_chat_typing_stop` | client → server | - |
| `meeting_chat_add_reaction` | client → server | - |
| `meeting_chat_reaction` | server → client | - |
| `meeting_participant_joined` | server → client | - |
| `meeting_participant_left` | server → client | - |

### HOST_ACTION sub-actions

| Action | Who | Effect |
|--------|-----|--------|
| `mute_participant` | host or co-host | Force-mutes target; emits `force_mute` to target |
| `remove_participant` | host or co-host | Kicks target; emits `removed_from_meeting` to target |
| `promote_participant` | host or co-host | Changes role; emits `role_updated` + `participant_promoted` |
| `end_meeting` | host only | Deletes room; emits `meeting_ended_by_host` to all |
| `mute_all` | host or co-host | Mutes all non-host; emits `all_participants_muted` |

### WebRTC Signaling Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `meeting_webrtc_offer` | bidirectional | `{ offer, fromUserId, fromUser, role, meetingId }` |
| `meeting_webrtc_answer` | bidirectional | `{ answer, fromUserId, meetingId }` |
| `meeting_webrtc_ice_candidate` | bidirectional | `{ candidate, fromUserId, meetingId }` |
| `webrtc_offer` | bidirectional | Legacy session signaling |
| `webrtc_answer` | bidirectional | Legacy session signaling |
| `webrtc_ice_candidate` | bidirectional | Legacy session signaling |

**Signaling rule:** existing participants create offers (`shouldOffer: true`), new joiner only answers.

### Socket Rooms

| Room Name | Members |
|-----------|---------|
| `user_{userId}` | User's personal room (all their connections) |
| `conversation_{id}` | All sockets that joined this conversation |
| `meeting_{id}` | All sockets in an active video call |
| `session_{id}` | All sockets in a study session |

---

## §4 Backend Services

### tokenService.js

| Export | Signature | Notes |
|--------|-----------|-------|
| `generateAccessToken(userId, sessionId)` | `→ string` | JWT, 15m, issuer `studynest-api` |
| `generateRefreshToken(userId, sessionId)` | `→ string` | JWT, 7d |
| `generateOnboardingToken(pendingId)` | `→ string` | JWT, 24h, `scope:'onboarding'` |
| `verifyToken(token, secret)` | `→ decoded` | Throws `TokenExpiredError` / `JsonWebTokenError` |

### streakService.js

| Export | Signature | Notes |
|--------|-----------|-------|
| `DAILY_GOAL_MINUTES` | `30` | Constant |
| `resetStreak(user, io?)` | `async` | Reset streak, fire `streak_lost` notification |
| `checkMissedDay(userId, io?)` | `async` | Check/reset expired streak |
| `tickStudyMinutes(userId, minutes, tz, source, io?)` | `async` | Core tick: adds minutes, handles streak transitions, fires milestone notifications |

### notificationService.js

| Export | Notes |
|--------|-------|
| `notify(io, opts)` | Creates DB Notification + emits `notification_new` + `notification:unread_count` socket events; respects per-user settings EXCEPT for `ALWAYS_SEND` types (`login_recorded`, `security_new_device_login`, `security_alert`) which bypass both `inApp` master toggle and per-category preference checks; `opts: { recipient, sender?, type, title, message, link?, entityId?, entityType?, data?, severity?, uniqueKey? }` |
| `DEFAULT_SETTINGS` | Default notification preference object |
| `PREF_MAP` | Maps notification type → user preference key |

### emailService.js

SMTP via Nodemailer (pooled, 3 connections, 8s timeout).

| Method | Purpose |
|--------|---------|
| `initialize()` | Lazy-init SMTP + verify |
| `sendOTP(email, otp, type)` | OTP email for forgot-password / verification / 2fa |
| `sendWelcomeEmail(email, username)` | Welcome after registration |
| `sendSecurityAlert(email, details)` | New device login alert |

### meetingStateService.js

In-memory `Map` (`activeRooms`) + Redis write-through (TTL 4h). Redis key prefix: `meeting:room:`.

| Export | Purpose |
|--------|---------|
| `getRoom(roomId)` | Get from memory |
| `setRoom(roomId, state)` | Set + persist to Redis |
| `hasRoom(roomId)` | Check existence |
| `deleteRoom(roomId)` | Remove + clear Redis |
| `getRoomState(roomId)` | With `participantsArray` |
| `getFullRoomState(roomId)` | Wire-format for client sync |
| `getAllRooms()` | All active rooms Map |
| `addParticipant(roomId, userId, data)` | Uses `buildParticipant()` from contracts |
| `updateParticipant(roomId, userId, updates)` | Partial update + persist |
| `removeParticipant(roomId, userId)` | Remove + persist |
| `setRoomHostId(roomId, hostId)` | Update host + persist |
| `getStalePeers()` | Returns `[{roomId, userId, username}]` with expired heartbeat |
| `restoreFromRedis()` | Called on startup |

### loginActivityService.js

| Method | Purpose |
|--------|---------|
| `recordSession(userId, ip, userAgent, deviceId, io)` | Parse UA, geo-IP via ipapi.co, create/update LoginSession; fires `login_recorded` notification on every login and `security_new_device_login` on new devices |
| `updateActivity(sessionId)` | Throttled `lastActiveAt` update (15-min cooldown) |
| `getClientIP(req)` | Extract real IP (handles X-Forwarded-For) |
| `parseUserAgent(ua)` | Returns `{ deviceType, os, browser, deviceName, fullBrowser }` |

### otpService.js

Generates 6-digit numeric OTPs, stored as bcrypt-hashed `VerificationToken` (10-min TTL).

### pushService.js

| Export | Purpose |
|--------|---------|
| `registerToken(userId, platform, token, deviceId?)` | Upsert PushToken |
| `unregisterToken(userId, token)` | Mark token as revoked |
| `sendPushNotification(userId, payload)` | Send to all active tokens for user |

### accessControl.js (helpers)

| Function | Purpose |
|----------|---------|
| `canAccessNote(userId, note)` | Checks visibility: public / partners / specific / only_me |
| `canAccessSession(userId, session)` | Creator/participant always allowed; others by type |
| `canJoinSession(userId, session)` | Stricter check for enrollment (full vs read) |

---

## §5 Middleware Exports

### auth.js

| Export | Purpose |
|--------|---------|
| `authenticate` | Requires valid Bearer JWT; populates `req.user`; validates LoginSession if `sessionId` in token |
| `onboardingAuth` | Validates onboarding-scope JWT; populates `req.pendingRegistration` |
| `optionalAuth` | Tries to authenticate but continues without user if no token |
| `refreshAuth` | Validates refresh token + checks it exists in user's token list |
| `requireOnboarded` | Rejects if `!req.user.isOnboarded` |
| `requireEmailVerified` | Rejects if `!req.user.isEmailVerified` |
| `authorize(...roles)` | Role-based authorization |

**Composed levels used in routes:**
```js
const fullAuth = [authenticate, requireOnboarded, requireEmailVerified]; // mutations
const readAuth = [authenticate, requireOnboarded];                        // reads
```

### cache.js

| Export | Key Pattern | TTL |
|--------|-------------|-----|
| `cache.userProfile` | `user:{id}:profile` | 30 min |
| `cache.userStats` | `user:{id}:stats` | 10 min |
| `cache.userSearch` | `search:users:{hash}` | 5 min |
| `cache.custom(keyFn, opts)` | Custom | Custom |
| `cache.versioned(keyParamsFn, opts)` | Versioned list cache | 5 min |
| `cacheManager.invalidateUser(userId)` | Increments version + deletes specific patterns | — |

---

## §6 Frontend Hooks

| Hook | Parameters | Returns | Purpose |
|------|-----------|---------|---------|
| `useSocket()` | — | `{ isConnected, connectionStatus, reconnect }` | Socket lifecycle + presence sync |
| `useRealtimeMessaging(conversationId?)` | optional id | `{ sendMessage, markAsRead, startTyping, stopTyping }` | Joins conversation room |
| `useSocketInvalidation()` | — | void | Wires socket events → TanStack Query invalidations; also refetches notifications on socket `connect` to catch missed events |
| `useWebRTC(options)` | `{ meetingId, userId, username, … }` | peers, localStream, cameraStream, screenStream, mediaState, isLocalSpeaking, media controls | Full WebRTC peer management with voice activity detection |
| `useMessages(chatId, enabled?)` | chatId, enabled | infinite query + deduped messages | Infinite-scroll chat messages |
| `useChats()` | — | deduped chats list | Chat list fetch |
| `useUsers(searchQuery?)` | optional query | users list | User search |
| `usePartnerRequests()` | — | `{ sent, received, loading }` | Partner request list + actions |
| `usePartners()` | — | partners list + removal | Accepted partners |
| `useInfiniteScroll(options)` | threshold, rootMargin | `{ ref, isFetching }` | Intersection Observer |
| `useRealisticTimeTracker(onUpdate?, source?)` | callback, source | void | Sends study minutes every 5 min |
| `useAIChat()` | — | messages, send, loading | AI chat state |
| `useMeetingChat(meetingId)` | meetingId | messages, send | In-meeting chat |
| `useNotifications()` | — | notifications, unreadCount, mark-read | Notification management |
| `useSocketConnected()` | — | boolean | Reactive socket status |
| `useSpeechToText()` | — | transcript, isListening, start, stop | Browser Speech API |
| `useVoiceRecording(opts)` | chatId, checkRestriction, refetchMessages, t | `{ isRecording, startRecording, sendRecording, cancelRecording, analyserRef, elapsedMs }` | Record & upload voice messages (max 2 min, auto-stop); Web Audio API AnalyserNode for real-time waveform |
| `useRestrictedAction(action)` | handler | wrapped handler | Guards behind email verification |
| `useMediaQuery(query)` | CSS media query | boolean | Responsive breakpoint |
| `useNoteComments(noteId)` | noteId | comments, add, reply | Note comment CRUD |
| `usePartnerSync()` | — | void | Syncs partner status from socket |
| `useKeyboardInset()` | — | keyboard height | Mobile keyboard inset |
| `useLockBodyScroll(lock)` | boolean | void | Lock body scroll for modals |
| `useWebWorkerProcessing()` | — | process function | Offload to Web Worker |
| `usePagePerformance()` | — | metrics | Page load/render perf |
| `useMeetingSocketLifecycle` | — | — | JOIN_MEETING/LEAVE_MEETING lifecycle |
| `useMeetingDerivedState` | — | role, isHost, participants | Derives role from raw state |
| `useMeetingAccessGate` | — | — | Checks `GET /api/meetings/:id/access` |
| `useMeetingLayoutPolicy` | — | layout decisions | Grid cols/rows, tile cap, sidebar mode |
| `useMeetingAIAssistant` | — | AI state | AI assistant within meeting |
| `useMeetingRecording` | — | — | Recording start/stop socket |
| `useMeetingTimer` | — | elapsed time | Meeting elapsed time counter |

---

## §7 Context Exports

| Context | State | Key exports |
|---------|-------|-------------|
| `AuthProvider` | `user`, `token`, `isLoading`, `error`, `fieldErrors` | `login()`, `register()`, `logout()`, `updateUser()`, `refreshUser()`, `loginWithGoogle()`, `clearError()`, `getFieldError()` |
| `ThemeProvider` | `theme: string` | `useTheme()`, `setTheme()` |
| `LanguageProvider` | `language: 'en'|'ar'`, `translations` | `useLanguage()`, `t(key)`, `setLanguage()` |
| `ToastProvider` | toast queue | `useToast()` → `showSuccess()`, `showError()`, `showInfo()`, `showWarning()` |
| `ChatHistoryProvider` | per-conversation history cache | `useChatHistory()` |
| `NavigationProvider` | `currentPath`, `prevPath` | `useNavigation()` |
| `PerformanceProvider` | FPS/perf metrics | `usePerformance()` |
| `AdaptivePerformanceProvider` | animation/quality level | `useAdaptivePerformance()` |

**LocalStorage keys:**
- `studynest_token` — access JWT
- `studynest_refresh_token` — refresh JWT
- `studynest_user` — serialized User object
- `studynest_onboarding_token` — scope-limited onboarding JWT

---

## §8 API Service Methods

Axios client in `src/services/api/client.ts`. Interceptors: auto-attach token, 401 → refresh, `SESSION_TERMINATED` → forced logout.

### Auth API

| Method | HTTP | Endpoint |
|--------|------|----------|
| `login(creds)` | POST | `/api/auth/login` |
| `register(data)` | POST | `/api/onboarding/initiate` |
| `logout()` | POST | `/api/auth/logout` |
| `getCurrentUser()` | GET | `/api/auth/me` |
| `checkUsername(username)` | POST | `/api/auth/check-username` |
| `forgotPassword(data)` | POST | `/api/auth/forgot-password` |
| `verifyOTP(data)` | POST | `/api/auth/verify-otp` |
| `resetPassword(data)` | POST | `/api/auth/reset-password` |
| `changePassword(data)` | POST | `/api/auth/change-password` |
| `refreshToken(token)` | POST | `/api/auth/refresh` |
| `loginWithGoogle(data)` | POST | `/api/auth/google` |
| `sendEmailVerification()` | POST | `/api/auth/send-email-verification` |
| `verifyEmail(otp)` | POST | `/api/auth/verify-email` |
| `requestEmailChange(data)` | POST | `/api/auth/request-email-change` |
| `confirmEmailChange(otp)` | POST | `/api/auth/confirm-email-change` |
| `request2FAEnable(method)` | POST | `/api/auth/2fa/enable/request` |
| `verify2FAEnable(otp)` | POST | `/api/auth/2fa/enable/verify` |
| `disable2FA(otp)` | POST | `/api/auth/2fa/disable` |
| `verify2FALogin(data)` | POST | `/api/auth/2fa/login/verify` |
| `getLoginSessions()` | GET | `/api/auth/sessions` |
| `terminateSession(id)` | DELETE | `/api/auth/sessions/:id` |
| `terminateOtherSessions()` | DELETE | `/api/auth/sessions/others` |
| `toggleSessionTrust(id, trust)` | PATCH | `/api/auth/sessions/:id/trust` |
| `deleteAccount()` | DELETE | `/api/auth/account` |
| `onboardingStep(n, data)` | PATCH | `/api/onboarding/step/:n` |
| `onboardingComplete()` | POST | `/api/onboarding/complete` |

### Notes API

| Method | HTTP | Endpoint |
|--------|------|----------|
| `getNotes(params)` | GET | `/api/notes/` |
| `getCommunityFeed()` | GET | `/api/notes/feed` |
| `createNote(data)` | POST | `/api/notes/` |
| `getNoteById(id)` | GET | `/api/notes/:id` |
| `getNotePreview(id)` | GET | `/api/notes/:id/preview` |
| `updateNote(id, data)` | PUT | `/api/notes/:id` |
| `deleteNote(id)` | DELETE | `/api/notes/:id` |
| `likeNote(id)` | POST | `/api/notes/:id/like` |
| `saveNote(id)` | POST | `/api/notes/:id/save` |
| `unsaveNote(id)` | DELETE | `/api/notes/:id/save` |
| `getSavedNotes()` | GET | `/api/notes/saved/list` |
| `getComments(noteId)` | GET | `/api/notes/:id/comments` |
| `addComment(noteId, content)` | POST | `/api/notes/:id/comments` |
| `replyToComment(commentId, content)` | POST | `/api/comments/:id/reply` |
| `likeComment(commentId)` | PUT | `/api/comments/:id/like` |
| `uploadNoteAttachment(file)` | POST | `/api/notes/upload-attachment` |

### Partners API

| Method | HTTP | Endpoint |
|--------|------|----------|
| `sendPartnerRequest(receiverId, message?)` | POST | `/api/partners/request` |
| `cancelPartnerRequest(receiverId)` | POST | `/api/partners/request/cancel` |
| `respondToPartnerRequest(id, status)` | PUT | `/api/partners/request/:id` |
| `getPartnerRequests()` | GET | `/api/partners/requests` |
| `getPartners()` | GET | `/api/partners/my-partners` |
| `discoverPartners(filters)` | GET | `/api/partners/discover` |
| `removePartner(partnerId)` | DELETE | `/api/partners/:partnerId` |
| `blockUser(targetUserId)` | POST | `/api/partners/block` |
| `unblockUser(targetUserId)` | POST | `/api/partners/unblock` |
| `reportUser(targetUserId, reason, details?)` | POST | `/api/partners/report` |

### Meetings API

| Method | HTTP | Endpoint |
|--------|------|----------|
| `createInstantMeeting(conversationId?, title?)` | POST | `/api/meetings/instant` |
| `getMeetingAccess(id)` | GET | `/api/meetings/:id/access` |
| `getMeeting(id)` | GET | `/api/meetings/:id` |
| `getMyMeetings()` | GET | `/api/meetings/my-meetings` |
| `joinMeeting(roomId)` | GET | `/api/meetings/:roomId/join` |
| `leaveMeeting(roomId)` | POST | `/api/meetings/:roomId/leave` |
| `endMeeting(roomId)` | POST | `/api/meetings/:roomId/end` |

---

## §9 TypeScript Types

### User

```typescript
interface User {
  id: string;
  email?: string;
  username: string;
  nickname?: string;
  dateOfBirth?: string;
  avatar?: string;
  profileImage?: string;
  bio?: string;
  subjects?: string[];
  level?: 'beginner' | 'intermediate' | 'advanced';
  studyStyle?: 'visual' | 'auditory' | 'kinesthetic' | 'reading';
  availableTimes?: TimeSlot[];
  location?: { country?: string; city?: string };
  isOnline: boolean;
  lastSeen?: string;
  matchPercentage?: number;
  relationshipStatus?: 'none' | 'partners' | 'pending_sent' | 'pending_received';
  stats?: { studyHours: number; sessionsCompleted: number; partnersConnected: number; notesCreated: number; currentStreak: number; longestStreak: number };
  preferences?: { theme: string; language: string; notifications: object; privacy: object };
  phoneNumber?: string;
  university?: string;
  institution?: string;
  major?: string;
  country?: string;
  age?: number;
  experiences?: string;
  interests?: string[];
  isPrivate?: boolean;
  streak?: number;
  studyHours?: number;
  weeklyActivity?: WeeklyActivity[];
  authProvider?: 'local' | 'google';
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  isOnboarded?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorMethod?: 'none' | 'email' | 'app' | 'sms';
}

interface TimeSlot { day: string; startTime: string; endTime: string }
interface WeeklyActivity { date: string; hours: number }
interface Match { user: User; compatibility: number; sharedSubjects: string[]; scheduleOverlap: number }
interface BlockedUser { id: string; name: string; username: string; avatar?: string; blockedAt: Date }
```

### Message / Chat

```typescript
interface Message {
  id: string;
  content: string;
  text?: string;
  timestamp: string;
  sender?: { id: string; username: string; nickname?: string; avatar?: string };
  type: 'text' | 'image' | 'file' | 'voice' | 'system';
  subtype?: 'invite';
  meta?: InviteMeta;
  metadata?: { fileUrl?: string; fileName?: string; fileSize?: number; fileType?: string; imageUrl?: string };
  reactions?: Record<string, string[]>;
  status?: 'sent' | 'delivered' | 'read';
  isRead?: boolean;
}

interface Chat {
  id: string;
  type: 'individual' | 'group';
  name?: string;
  participants: string[];
  participantNames: string[];
  participantAvatars: string[];
  lastMessage?: Message;
  unreadCount: number;
  isOnline?: boolean;
  isTyping?: boolean;
  admins?: string[];
  createdBy?: string;
  description?: string;
  avatarUrl?: string;
  lastActivity?: string;
  directKey?: string;
  userSettings?: { isArchived?: boolean; isPinned?: boolean; isMuted?: boolean; category?: string };
}

type ChatStatus = { canSend: boolean; reason?: 'ok' | 'not_partners' | 'blocked'; isBlockedByMe?: boolean }
type InviteKind = 'room' | 'session' | 'note'
interface InviteMeta { kind: InviteKind; entityId: string; title?: string; previewSnippet?: string; conversationId?: string; invitedUserId?: string; createdBy?: string }
```

### Note

```typescript
interface Note {
  id: string;
  userId?: string;
  userName: string;
  userAvatar?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: string;
  timestamp: string;
  visibility: 'public' | 'partners' | 'only_me' | 'specific';
  allowedUserIds?: string[];
  viewCount?: number;
  likeCount?: number;
  likedByMe?: boolean;
  commentCount?: number;
  author?: User;
  createdAt?: string;
  publishedAt?: string;
}

interface NoteComment { id: string; content: string; author: CommentAuthor; noteId: string; createdAt: string; likeCount?: number; replies?: NoteComment[] }
```

### Session

```typescript
interface StudySession {
  id: string;
  title: string;
  subject?: string;
  creator: User;
  type: 'public' | 'partners' | 'specific';
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  scheduledFor: string;
  durationMinutes: number;
  participants: SessionParticipant[];
  maxParticipants: number;
}
interface SessionParticipant { user: User; joinedAt: string; leftAt?: string; studyTime?: number }
```

### Partner

```typescript
interface PartnerRequest {
  id: string;
  sender: User;
  receiver: User;
  status: 'pending' | 'accepted' | 'rejected';
  message?: string;
  matchPercentage?: number;
  respondedAt?: string;
}
```

### WebRTC

```typescript
interface PeerConnection {
  userId: string;
  username: string;
  nickname?: string;
  profileImage?: string;
  role: 'host' | 'co-host' | 'participant' | 'viewer';
  connection: RTCPeerConnection | null;
  stream?: MediaStream;
  mediaState: MediaState;
  networkQuality: NetworkQuality;
  isSpeaking?: boolean;
  isRecording?: boolean;
  isHandRaised?: boolean;
  connectionState?: ConnectionState;
}
interface MediaState { isAudioOn: boolean; isVideoOn: boolean; isScreenSharing: boolean }
interface NetworkQuality { level: 'excellent' | 'good' | 'fair' | 'poor'; latency: number; packetsLost: number; bandwidth: number }
type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'disconnected'
```

---

## §10 Caching Keys + TTLs

| Resource | Key Pattern | TTL |
|----------|-------------|-----|
| User profile | `user:{id}:profile` | 30 min |
| User stats | `user:{id}:stats` | 10 min |
| User search | `search:users:{queryHash}` | 5 min |
| Partner list | `partners:list:{userId}` | 10 min |
| Partner discovery | `partners:discover:v{version}:{userId}:{filterKey}` | 5 min |
| Notes list | `notes:list:{userId}:{filters}` | 5 min |
| Single note | `note:{id}` | 30 min |
| Session list | `sessions:list:v{version}:{userId}:{filters}` | 5 min |
| Meeting room state | `meeting:room:{id}` (Redis only) | 4 h |
| Scheduler lock | `lock:scheduler:session_notifications` | 90 s |

**Versioned cache:** `v{version}` is a Redis counter. `cacheManager.invalidateUser(userId)` increments it — instantly invalidates all list caches without needing to enumerate keys.

---

## §11 Deployment + Environment Variables

| Layer | Platform |
|-------|----------|
| Frontend | Vercel (SPA, all routes → `/`) |
| Backend | Render.com (Node web service, `backend/` root, port 10000) |
| Database | MongoDB Atlas (`studynest_production`) |
| Cache | Upstash Redis (optional) |
| Media | Cloudinary |
| Email | Gmail SMTP |

### Backend `.env`

```env
PORT=10000
NODE_ENV=production
NODE_VERSION=20.11.0
MONGODB_URI=mongodb+srv://...
MONGODB_DB_NAME=studynest_production
JWT_SECRET=<min 32 chars>
JWT_REFRESH_SECRET=<min 32 chars>
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d
SESSION_SECRET=<min 32 chars>
CSRF_SECRET=<min 32 chars>
CORS_ORIGIN=https://studynest.dev,https://www.studynest.dev
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash
GEMINI_IMAGE_MODEL=gemini-2.0-flash
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=studynest.noreply@gmail.com
EMAIL_PASS=<gmail app password>
EMAIL_FROM=StudyNest <studynest.noreply@gmail.com>
UPSTASH_REDIS_REST_URL=https://...upstash.io
UPSTASH_REDIS_REST_TOKEN=...
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Frontend `.env`

```env
VITE_API_BASE_URL=http://localhost:3001
VITE_GOOGLE_CLIENT_ID=<google-oauth-client-id>
```

---

## §12 Testing

```bash
cd backend && npm test
```

- Framework: Jest 29 + Supertest
- DB: `mongodb-memory-server` (no real DB needed)
- Sequential: `maxWorkers: 1`
- `tests/globalSetup.js` / `tests/globalTeardown.js` — start/stop in-memory server
- `tests/env.js` — patches `process.env` before any app module loads

**Test files:**

| File | Coverage |
|------|----------|
| `auth.test.js` | Registration, login, 2FA, Google OAuth, sessions |
| `users.test.js` | Profile CRUD, search, stats, preferences |
| `notes.test.js` | Note CRUD, likes, bookmarks, visibility rules |
| `sessions.test.js` | Session CRUD, join/leave/start/end |
| `messages.test.js` | Conversation creation, messaging, group ops |
| `partners.test.js` | Partner requests, accept/reject, block/report |
| `meetingState.test.js` | `meetingStateService` unit tests |
