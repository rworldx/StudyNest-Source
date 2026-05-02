import { apiClient } from '../client';
import type { BackendSession } from '../types/backend';
import type { BackendResponse, ApiResponse } from '../types/common';

// ── Sessions Service ────────────────────────────────────────────────────────

export class SessionsService {
  async createSession(sessionData: Partial<BackendSession>): Promise<BackendSession> {
    const response = await apiClient.post<BackendResponse<BackendSession>>('/sessions', sessionData);
    const payload = response.data;
    const session = payload?.session || payload?.sessions || payload?.data;
    if (payload?.success && session) {
      return session;
    }
    throw new Error(payload?.error?.message || 'Failed to create session');
  }

  async getSessions(params?: Record<string, unknown>): Promise<{ data: BackendSession[]; pagination?: BackendResponse<unknown>['pagination'] }> {
    const response = await apiClient.get('/sessions', { params });
    const payload = response.data;
    if (payload?.success && (payload.sessions || payload.data)) {
      return { data: payload.sessions || payload.data, pagination: payload.pagination };
    }
    throw new Error(payload?.error?.message || 'Failed to get sessions');
  }

  async joinSession(sessionId: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>(`/sessions/${sessionId}/join`);
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to join session');
    }
  }

  async leaveSession(sessionId: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>(`/sessions/${sessionId}/leave`);
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to leave session');
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    const response = await apiClient.delete<ApiResponse>(`/sessions/${sessionId}`);
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to delete session');
    }
  }

  async cancelSession(sessionId: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>(`/sessions/${sessionId}/cancel`);
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to cancel session');
    }
  }

  async editSession(sessionId: string, data: Partial<BackendSession>): Promise<BackendSession> {
    const response = await apiClient.put<{ success: boolean; session?: BackendSession; error?: { message?: string } }>(`/sessions/${sessionId}`, data);
    if (response.data?.success && response.data.session) {
      return response.data.session;
    }
    throw new Error(response.data?.error?.message || 'Failed to edit session');
  }

  async inviteToSession(sessionId: string, targetUserId: string): Promise<void> {
    const response = await apiClient.post(`/sessions/${sessionId}/invite`, { targetUserId });
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to send invite');
    }
  }

  async getSessionById(id: string): Promise<BackendResponse<BackendSession>> {
    const response = await apiClient.get<BackendResponse<BackendSession>>(`/sessions/${id}`);
    return response.data;
  }

  async getSessionPreview(id: string): Promise<BackendResponse<BackendSession>> {
    const response = await apiClient.get<BackendResponse<BackendSession>>(`/sessions/${id}/preview`);
    return response.data;
  }

  async getMySessionsActivity(weeks: number = 1): Promise<{ dailyMinutesISO: number[]; totalMinutes: number }> {
    const response = await apiClient.get('/sessions/my-activity', { params: { weeks } });
    const payload = response.data;
    if (payload?.success && payload.weeklyActivity?.currentWeek?.dailyStudyMinutes) {
      const arr = (payload.weeklyActivity.currentWeek.dailyStudyMinutes || []) as number[];
      const total = Number(payload.weeklyActivity.currentWeek?.totalStudyMinutes || 0);
      return { dailyMinutesISO: Array.isArray(arr) ? arr : [0, 0, 0, 0, 0, 0, 0], totalMinutes: total };
    }
    if (payload?.success && Array.isArray(payload.weeklyActivity?.currentWeek?.dailyStudyMinutes)) {
      const arr = payload.weeklyActivity.currentWeek.dailyStudyMinutes as number[];
      const total = Number(payload.weeklyActivity?.currentWeek?.totalStudyMinutes || 0);
      return { dailyMinutesISO: arr, totalMinutes: total };
    }
    return { dailyMinutesISO: [0, 0, 0, 0, 0, 0, 0], totalMinutes: 0 };
  }
}
