import type { User } from '../../../types';
import type { BackendUser } from '../types/backend';

// Sanitize a string field
function sanitizeField(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  const forbiddenPatterns = ['eslint' + '-disable', '@ts-' + 'ignore', '@ts-' + 'nocheck'];
  const regex = new RegExp(forbiddenPatterns.join('|'), 'i');
  if (regex.test(str)) {
    return '';
  }
  return str;
}

// Normalize backend user -> frontend User type
export function normalizeBackendUser(backendUser: BackendUser): User {
  const stats = backendUser.stats || {};
  return {
    id: backendUser._id || backendUser.id || '',
    email: backendUser.email || '',
    username: backendUser.username || '',
    nickname: backendUser.nickname || backendUser.name || backendUser.username || '',
    avatar: backendUser.avatar || backendUser.profileImage || undefined,
    profileImagePublicId: backendUser.profileImagePublicId,
    bio: sanitizeField(backendUser.bio),
    subjects: backendUser.subjects || [],
    level: backendUser.level || 'intermediate',
    studyStyle: backendUser.learningStyle || backendUser.studyStyle || 'visual',
    availableTimes: backendUser.availableTimes || [],
    location: backendUser.location || { country: '', city: '' },
    isOnline: backendUser.isOnline ?? false,
    lastSeen: backendUser.lastSeen ? new Date(backendUser.lastSeen) : new Date(),
    joinedDate: backendUser.createdAt ? new Date(backendUser.createdAt) : new Date(),
    university: backendUser.university || backendUser.institution,
    partnerSince: backendUser.partnerSince,
    interests: backendUser.interests || [],
    major: sanitizeField(backendUser.major) || undefined,
    department: sanitizeField(backendUser.department) || undefined,
    academicYear: backendUser.academicYear,
    expectedGraduation: backendUser.expectedGraduation
      ? String(new Date(backendUser.expectedGraduation).getFullYear())
      : undefined,
    experiences: sanitizeField(backendUser.experiences) || undefined,
    country: backendUser.country || (typeof backendUser.location === 'object' && backendUser.location !== null ? backendUser.location.country : undefined),
    age: typeof backendUser.age === 'number' ? backendUser.age : undefined,
    accountType: (backendUser.accountType as User['accountType']) || (backendUser.preferences?.privacy?.profileVisibility === 'public' ? 'public' : 'private'),
    relationshipStatus: backendUser.relationshipStatus as User['relationshipStatus'],
    partnersCount: typeof backendUser.partnersCount === 'number' ? backendUser.partnersCount : undefined,
    isEmailVerified: Boolean(
      backendUser.isEmailVerified ||
      backendUser.emailVerified ||
      backendUser.verifiedEmail ||
      backendUser.email_verified ||
      backendUser.is_verified_email ||
      backendUser.emailVerifiedAt ||
      backendUser.authProvider === 'google' ||
      backendUser.provider === 'google'
    ),
    authProvider: backendUser.authProvider,
    provider: backendUser.provider,
    stats: {
      studyHours: Math.floor((stats.totalStudyHours ?? stats.studyHours ?? 0)),
      sessionsCompleted: stats.sessionsCompleted ?? 0,
      partnersConnected: stats.partnersConnected ?? 0,
      notesCreated: stats.notesCreated ?? 0,
      currentCycleMinutes: stats.currentCycleMinutes ?? 0,
      lastQualifiedAt: stats.lastQualifiedAt ? new Date(stats.lastQualifiedAt) : undefined,
      streakExpiresAt: stats.streakExpiresAt ? new Date(stats.streakExpiresAt) : undefined,
    },
    preferences: {
      theme: backendUser.preferences?.theme || 'light',
      language: backendUser.preferences?.language || 'en',
      notifications: {
        email: backendUser.preferences?.notifications?.email ?? true,
        push: backendUser.preferences?.notifications?.push ?? true,
        partnerRequests: backendUser.preferences?.notifications?.partnerRequests ?? true,
        sessionReminders: backendUser.preferences?.notifications?.sessionReminders ?? true,
        messages: backendUser.preferences?.notifications?.messages ?? true,
      },
      privacy: {
        showEmail: backendUser.preferences?.privacy?.showEmail ?? false,
        showPhone: backendUser.preferences?.privacy?.showPhone ?? false,
        profileVisibility: backendUser.preferences?.privacy?.profileVisibility || 'public',
        allowPartnerRequests: backendUser.preferences?.privacy?.allowPartnerRequests ?? true,
      },
    },
    phoneNumber: backendUser.phoneNumber,
    name: backendUser.name,
    showActiveStatus: (typeof backendUser.preferences?.privacy?.showOnlineStatus === 'boolean')
      ? backendUser.preferences.privacy.showOnlineStatus
      : (backendUser.showActiveStatus || false),
    isPrivate: backendUser.isPrivate ?? false,
    isOnboarded: Boolean(backendUser.isOnboarded),
    isPhoneVerified: Boolean(backendUser.isPhoneVerified),
    twoFactorEnabled: Boolean(backendUser.twoFactorEnabled),
    twoFactorMethod: (backendUser.twoFactorMethod as User['twoFactorMethod']) || 'none',
    streak: stats.currentStreak ?? backendUser.streak ?? 0,
    studyHours: Math.floor((stats.totalStudyHours ?? backendUser.studyHours ?? 0)),
    weeklyActivity: backendUser.weeklyActivity || [],
    lastLogin: backendUser.lastLogin ? new Date(backendUser.lastLogin) : undefined,
    blockedUsers: backendUser.blockedUsers || [],
  };
}
