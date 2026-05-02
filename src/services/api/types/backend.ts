import type { PartnerRequest, TimeSlot, WeeklyActivity } from '../../../types';

// ── Backend Schema Interfaces ──────────────────────────────────────────────

export interface BackendUser {
  _id?: string;
  id?: string;
  email?: string;
  username?: string;
  nickname?: string;
  name?: string;
  dateOfBirth?: string | Date;
  avatar?: string;
  profileImage?: string;
  profileImagePublicId?: string;
  bio?: string;
  subjects?: string[];
  level?: string;
  learningStyle?: string;
  studyStyle?: string;
  availableTimes?: TimeSlot[];
  location?: { country: string; city: string } | string;
  isOnline?: boolean;
  lastSeen?: string | Date;
  createdAt?: string | Date;
  partnerSince?: string | Date;
  interests?: string[];
  major?: string;
  department?: string;
  academicYear?: string;
  expectedGraduation?: string | Date;
  experiences?: string;
  country?: string;
  age?: number;
  accountType?: string;
  relationshipStatus?: 'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'blocked';
  partnersCount?: number;
  isEmailVerified?: boolean;
  emailVerified?: boolean;
  verifiedEmail?: boolean;
  email_verified?: boolean;
  is_verified_email?: boolean;
  emailVerifiedAt?: string | Date;
  authProvider?: string;
  provider?: string;
  matchPercentage?: number;
  stats?: {
    totalStudyHours?: number;
    studyHours?: number;
    sessionsCompleted?: number;
    partnersConnected?: number;
    notesCreated?: number;
    currentStreak?: number;
    lastQualifiedAt?: string | Date;
    streakExpiresAt?: string | Date;
    currentCycleMinutes?: number;
  };
  preferences?: {
    theme?: 'light' | 'dark';
    language?: string;
    notifications?: {
      email?: boolean;
      push?: boolean;
      partnerRequests?: boolean;
      sessionReminders?: boolean;
      messages?: boolean;
    };
    privacy?: {
      showEmail?: boolean;
      showPhone?: boolean;
      profileVisibility?: 'public' | 'partners' | 'private';
      allowPartnerRequests?: boolean;
      showOnlineStatus?: boolean;
    };
  };
  phoneNumber?: string;
  showActiveStatus?: boolean;
  isPrivate?: boolean;
  isOnboarded?: boolean;
  isPhoneVerified?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorMethod?: 'none' | 'email' | 'app' | 'sms';
  streak?: number;
  studyHours?: number;
  weeklyActivity?: WeeklyActivity[];
  lastLogin?: string | Date;
  blockedUsers?: string[];
  university?: string;
  institution?: string;
}

export interface BackendChat {
  _id?: string;
  id?: string;
  type?: string;
  name?: string;
  participants?: (string | BackendUser)[];
  participantNames?: string[];
  participantAvatars?: string[];
  participantUsernames?: string[];
  lastMessage?: BackendMessage;
  unreadCount?: number;
  isOnline?: boolean;
  admins?: (string | BackendUser)[];
  createdBy?: string | BackendUser;
  description?: string;
  avatarUrl?: string;
}

export interface BackendMessage {
  _id?: string;
  id?: string;
  content: string;
  createdAt?: string | Date;
  timestamp?: string | Date;
  sender?: BackendUser;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  type?: string;
  isRead?: boolean;
  subtype?: string;
  meta?: Record<string, unknown>;
}

export interface BackendSession {
  _id?: string;
  id?: string;
  title: string;
  description?: string;
  startTime: string | Date;
  scheduledFor?: string | Date;
  endTime?: string | Date;
  duration?: number;
  durationMinutes?: number;
  creator?: string | BackendUser;
  host?: string | BackendUser;
  status?: string;
  isCompleted?: boolean;
  type?: string;
  subject?: string;
  tags?: string[];
  participantLimit?: number;
  maxParticipants?: number;
  participants?: (string | BackendUser)[];
  isActive?: boolean;
  sessionLink?: string;
  requirements?: string[];
  materials?: string[];
}

export interface BackendAttachment {
  url?: string;
  type?: string;
  name?: string;
}

export interface BackendNote {
  _id?: string;
  id?: string;
  title: string;
  content: string;
  subject?: string;
  author?: string | BackendUser;
  userId?: string;
  visibility?: string;
  tags?: string[];
  attachments?: BackendAttachment[];
  mediaUrls?: string[];
  mediaTypes?: string[];
  mediaUrl?: string;
  mediaType?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  isLiked?: boolean;
  isSaved?: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  publishedAt?: string | Date;
  comments?: BackendComment[];
  shares?: number;
  likes?: string[];
  likedByMe?: boolean;
}

export interface BackendComment {
  _id?: string;
  id?: string;
  content: string;
  author?: string | BackendUser;
  authorName?: string;
  authorAvatar?: string;
  noteId?: string;
  createdAt?: string | Date;
  likeCount?: number;
  isLiked?: boolean;
  replies?: BackendComment[];
}

export interface BackendPartnerRequest {
  _id: string;
  id: string;
  sender: BackendUser;
  receiver: BackendUser;
  senderId: string;
  receiverId: string;
  senderName?: string;
  senderUsername?: string;
  senderAvatar?: string;
  receiverName?: string;
  message?: string;
  status: PartnerRequest['status'];
  createdAt: string;
  timestamp: string;
}

export interface BackendMeeting {
  _id?: string;
  id?: string;
  title: string;
  description?: string;
  host?: string | BackendUser;
  startTime?: string | Date;
  scheduledFor?: string | Date;
  duration?: number;
  subject?: string;
  status?: 'scheduled' | 'active' | 'completed' | 'cancelled';
  participants?: Array<{ user: string | BackendUser; joinedAt: string }>;
  roomUrl?: string;
  accessCode?: string;
  visibility?: 'public' | 'partners' | 'private';
  tags?: string[];
  settings?: Record<string, unknown>;
}
