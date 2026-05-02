import { apiClient } from '../client';

// ── Notifications Service ───────────────────────────────────────────────────

export class NotificationsService {
  async getNotifications(params?: {
    page?: number;
    limit?: number;
    type?: string;
    unread?: boolean;
  }): Promise<{ notifications: Record<string, unknown>[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasMore: boolean } }> {
    const response = await apiClient.get('/notifications', { params: { ...params, unread: params?.unread ? 'true' : undefined } });
    if (response.data?.success) return response.data.data;
    throw new Error(response.data?.error?.message || 'Failed to fetch notifications');
  }

  async getUnreadCount(): Promise<number> {
    const response = await apiClient.get('/notifications/unread-count');
    if (response.data?.success) return response.data.data.count;
    return 0;
  }

  async getNotificationCounts(): Promise<{ unread: number; social: number; sessions: number; messages: number; activity: number; security: number }> {
    const response = await apiClient.get('/notifications/counts');
    if (response.data?.success) return response.data.data.counts;
    return { unread: 0, social: 0, sessions: 0, messages: 0, activity: 0, security: 0 };
  }

  async getNotificationPreview(): Promise<{ notifications: Record<string, unknown>[]; unreadCount: number }> {
    const response = await apiClient.get('/notifications/preview');
    if (response.data?.success) {
      const { notifications, count } = response.data.data;
      return { notifications, unreadCount: count ?? 0 };
    }
    return { notifications: [], unreadCount: 0 };
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    await apiClient.patch(`/notifications/${notificationId}/read`);
  }

  async markAllNotificationsAsRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  }

  async deleteNotification(notificationId: string): Promise<void> {
    await apiClient.delete(`/notifications/${notificationId}`);
  }

  async clearReadNotifications(): Promise<void> {
    await apiClient.delete('/notifications');
  }

  async getNotificationSettings(): Promise<Record<string, boolean>> {
    const response = await apiClient.get('/notifications/settings');
    if (response.data?.success) return response.data.data.settings;
    throw new Error('Failed to fetch notification settings');
  }

  async updateNotificationSettings(settings: Record<string, boolean>): Promise<Record<string, boolean>> {
    const response = await apiClient.patch('/notifications/settings', settings);
    if (response.data?.success) return response.data.data.settings;
    throw new Error('Failed to update notification settings');
  }

  // Push Tokens
  async registerPushToken(platform: 'ios' | 'android' | 'web', token: string, deviceId?: string): Promise<void> {
    await apiClient.post('/push-tokens', { platform, token, deviceId });
  }

  async unregisterPushToken(token: string): Promise<void> {
    await apiClient.delete('/push-tokens', { data: { token } });
  }
}
