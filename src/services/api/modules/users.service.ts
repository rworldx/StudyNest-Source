import { apiClient } from '../client';
import { normalizeBackendUser } from '../mappers/users.mapper';
import type { BackendUser } from '../types/backend';
import type { BackendResponse } from '../types/common';

// ── Users Service ───────────────────────────────────────────────────────────

export class UsersService {
  async updateProfile(profileData: Partial<BackendUser>): Promise<BackendUser> {
    const response = await apiClient.put<BackendResponse<BackendUser>>('/users/profile', profileData);
    if (response.data?.success && response.data?.user) {
      const normalized = response.data.user;
      localStorage.setItem('studynest_user', JSON.stringify(normalizeBackendUser(normalized)));
      return normalized;
    }
    throw new Error(response.data?.error?.message || 'Profile update failed');
  }

  async tickStreak(minutes: number, timezone?: string, source = 'app'): Promise<{ todayMinutes: number; currentStreak: number; longestStreak: number; totalHours?: number; updatedToday: boolean }> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('studynest_token') : null;
    if (!token) {
      throw new Error('Unauthenticated streak tick attempt');
    }
    const response = await apiClient.post('/users/streak/tick', { minutes, timezone, source });
    if (response.data?.success && response.data?.data) {
      return response.data.data;
    }
    throw new Error(response.data?.error?.message || 'Failed to update streak');
  }

  async checkStreak(timezone?: string): Promise<{ currentStreak: number; longestStreak: number; wasReset: boolean }> {
    const tz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const response = await apiClient.get(`/users/streak/check?timezone=${encodeURIComponent(tz)}`);
    if (response.data?.success && response.data?.data) {
      return response.data.data;
    }
    throw new Error('Failed to check streak');
  }

  async getWeeklyActivity(): Promise<{ weekStart: string; weekEnd: string; dailyStudyMinutes: Record<string, number>; totalWeekMinutes: number }> {
    let response = await apiClient.get('/users/weekly-activity', { headers: { 'Cache-Control': 'no-cache' } });
    if (response.status === 304) {
      response = await apiClient.get(`/users/weekly-activity?_=${Date.now()}`);
    }
    if (response.data?.success && response.data?.data) {
      return {
        weekStart: response.data.data.weekStart,
        weekEnd: response.data.data.weekEnd,
        dailyStudyMinutes: response.data.data.dailyStudyMinutes || {},
        totalWeekMinutes: Number(response.data.data.totalWeekMinutes || 0)
      };
    }
    throw new Error(response.data?.error?.message || 'Failed to get weekly activity');
  }

  async resetWeeklyActivity(): Promise<{ weekStart: string; weekEnd: string; dailyStudyMinutes: Record<string, number>; totalWeekMinutes: number }> {
    const response = await apiClient.post('/users/weekly-activity/reset');
    if (response.data?.success && response.data?.data) {
      return {
        weekStart: response.data.data.weekStart,
        weekEnd: response.data.data.weekEnd,
        dailyStudyMinutes: response.data.data.dailyStudyMinutes || {},
        totalWeekMinutes: Number(response.data.data.totalWeekMinutes || 0)
      };
    }
    throw new Error(response.data?.error?.message || 'Failed to reset weekly activity');
  }

  async resetStudyHours(): Promise<number> {
    const response = await apiClient.post('/users/study-hours/reset');
    if (response.data?.success) {
      return Number(response.data?.data?.totalHours ?? 0);
    }
    throw new Error(response.data?.error?.message || 'Failed to reset study hours');
  }

  async searchUsers(params: {
    subjects?: string;
    level?: string;
    studyStyle?: string;
    university?: string;
    country?: string;
    search?: string;
    limit?: number;
    page?: number;
  }): Promise<BackendUser[]> {
    const response = await apiClient.get<BackendResponse<BackendUser[]>>('/users/search', { params });
    if (response.data?.success) {
      return response.data.users || response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'User search failed');
  }

  async getUserById(userId: string): Promise<BackendUser> {
    const response = await apiClient.get<BackendResponse<BackendUser>>(`/users/profile/${userId}`);
    if (response.data?.success && response.data?.user) {
      return response.data.user;
    }
    throw new Error(response.data?.error?.message || 'Failed to get user');
  }

  async toggleFocusMode(enabled: boolean): Promise<boolean> {
    const response = await apiClient.put('/users/preferences/focus-mode', { enabled });
    if (response.data?.success) {
      return response.data.focusMode;
    }
    throw new Error(response.data?.error?.message || 'Failed to toggle focus mode');
  }

  async updateOnlineStatus(isOnline: boolean): Promise<boolean> {
    const response = await apiClient.put('/users/online-status', { isOnline });
    if (response.data?.success) {
      return response.data.isOnline;
    }
    throw new Error(response.data?.error?.message || 'Failed to update online status');
  }

  async updateMessagingPreferences(prefs: {
    sortBy?: 'recent' | 'unread' | 'pinned';
    filterCategory?: 'all' | 'general' | 'study' | 'personal' | 'work';
    compactSidebar?: boolean;
    enterToSend?: boolean;
  }): Promise<Record<string, unknown>> {
    const response = await apiClient.put('/users/preferences/messaging', prefs);
    if (response.data?.success) {
      return response.data.messaging;
    }
    throw new Error(response.data?.error?.message || 'Failed to update messaging preferences');
  }

  async getBlockedUsers(): Promise<Array<{ _id: string; username: string; nickname?: string; profileImage?: string }>> {
    const response = await apiClient.get('/users/blocked');
    if (response.data?.success) {
      return response.data.blockedUsers || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get blocked users');
  }

  // Activity
  async getMyLikesActivity(): Promise<Record<string, unknown>[]> {
    const response = await apiClient.get<BackendResponse<Record<string, unknown>[]>>('/users/activity/likes');
    if (response.data?.success) return response.data.data || [];
    throw new Error(response.data?.error?.message || 'Failed to get likes activity');
  }

  async getMyCommentsActivity(): Promise<Record<string, unknown>[]> {
    const response = await apiClient.get<BackendResponse<Record<string, unknown>[]>>('/users/activity/comments');
    if (response.data?.success) return response.data.data || [];
    throw new Error(response.data?.error?.message || 'Failed to get comments activity');
  }
}
