export interface TimeSlot {
  day: string;
  startTime: string;
  endTime: string;
}

export interface WeeklyActivity {
  date: string;
  hours: number;
}

export interface User {
  id: string;
  email?: string;
  username: string;
  nickname: string;
  dateOfBirth?: string;
  avatar?: string;
  profileImage?: string;
  profileImagePublicId?: string;
  bio?: string;
  subjects?: string[];
  level?: string;
  studyStyle?: string;
  availableTimes?: TimeSlot[];
  // Allow legacy/string locations from mocks or older data
  location?: {
    country: string;
    city: string;
  } | string;
  isOnline: boolean;
  lastSeen?: Date;
  joinedDate?: Date;
  // Newly surfaced fields for partner cards
  matchPercentage?: number;
  accountType?: 'public' | 'private' | 'partners';
  relationshipStatus?: 'none' | 'pending_sent' | 'pending_received' | 'accepted' | 'blocked';
  partnersCount?: number;
  stats?: {
    studyHours: number;
    sessionsCompleted: number;
    partnersConnected: number;
    notesCreated: number;
    currentCycleMinutes?: number;
    lastQualifiedAt?: Date;
    streakExpiresAt?: Date;
  };
  preferences?: {
    theme: 'light' | 'dark';
    language: string;
    notifications: {
      email: boolean;
      push: boolean;
      partnerRequests: boolean;
      sessionReminders: boolean;
      messages: boolean;
    };
    privacy: {
      showEmail: boolean;
      showPhone: boolean;
      profileVisibility: 'public' | 'partners' | 'private';
      allowPartnerRequests: boolean;
      // Whether to show online status to others
      showOnlineStatus?: boolean;
    };
  };

  // Additional fields
  phoneNumber?: string;
  name?: string;
  // Optional extended profile fields used by Profile page
  university?: string;
  major?: string;
  country?: string;
  age?: number;
  department?: string;
  academicYear?: string;
  expectedGraduation?: string;
  experiences?: string;
  interests?: string[];
  // Legacy fields for backward compatibility
  showActiveStatus?: boolean;
  isPrivate?: boolean;
  streak?: number;
  studyHours?: number;
  weeklyActivity?: WeeklyActivity[];
  blockedUsers?: string[];
  // Verification & Auth Provider
  authProvider?: 'google' | 'email' | 'apple' | string;
  provider?: 'google' | 'email' | 'apple' | string;
  isEmailVerified?: boolean;
  emailVerified?: boolean;
  verifiedEmail?: boolean;
  emailVerifiedAt?: string | Date;
  isPhoneVerified?: boolean;
  isOnboarded?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorMethod?: 'none' | 'email' | 'app' | 'sms';
  // Partnership metadata
  partnerSince?: string | Date;
  lastLogin?: string | Date;
  institution?: string;
}

export interface Match {
  user: User;
  compatibility: number;
  sharedSubjects: string[];
  scheduleOverlap: number;
}

export interface BlockedUser {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  blockedAt: Date;
}
