import axios from 'axios';
import { apiClient } from '../client';
import { API_BASE_URL } from '../config';
import type { BackendMeeting } from '../types/backend';
import type { BackendResponse } from '../types/common';

// ── Meetings Service ────────────────────────────────────────────────────────

export class MeetingsService {
  async createMeeting(meetingData: {
    title: string;
    description?: string;
    scheduledFor?: string;
    duration?: number;
    subject?: string;
    tags?: string[];
    visibility?: 'public' | 'partners' | 'private';
    settings?: Record<string, unknown>;
  }): Promise<BackendMeeting> {
    const response = await apiClient.post<BackendResponse<BackendMeeting>>('/meetings/create', meetingData);
    if (response.data?.success) {
      return response.data.meeting || response.data.data || {} as BackendMeeting;
    }
    throw new Error(response.data?.error?.message || 'Failed to create meeting');
  }

  async createInstantMeeting(options?: { conversationId?: string; title?: string }): Promise<BackendMeeting & { reused?: boolean }> {
    const response = await apiClient.post<BackendResponse<BackendMeeting> & { reused?: boolean }>('/meetings/instant', options || {});
    if (response.data?.success) {
      const result = response.data.data || response.data.meeting || {} as BackendMeeting;
      if (response.data.reused) {
        (result as BackendMeeting & { reused?: boolean }).reused = true;
      }
      return result as BackendMeeting & { reused?: boolean };
    }
    throw new Error(response.data?.error?.message || 'Failed to create instant meeting');
  }

  async getMeetingAccess(meetingId: string): Promise<{ allowed: boolean; reason?: string; message?: string }> {
    try {
      const response = await apiClient.get(`/meetings/${meetingId}/access`);
      return response.data;
    } catch (error: unknown) {
      const axiosError = error as { response?: { data: { allowed: boolean; reason?: string; message?: string } } };
      if (axiosError.response?.data) {
        return axiosError.response.data;
      }
      throw error;
    }
  }

  async joinMeeting(meetingId: string): Promise<BackendMeeting> {
    const response = await apiClient.get<BackendResponse<BackendMeeting>>(`/meetings/${meetingId}/join`);
    if (response.data?.success) {
      return response.data.meeting || response.data.data || {} as BackendMeeting;
    }
    throw new Error(response.data?.error?.message || 'Failed to join meeting');
  }

  async leaveMeeting(meetingId: string): Promise<void> {
    const response = await apiClient.post(`/meetings/${meetingId}/leave`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to leave meeting');
    }
  }

  async endMeeting(meetingId: string): Promise<void> {
    const response = await apiClient.post(`/meetings/${meetingId}/end`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to end meeting');
    }
  }

  async getMeeting(meetingId: string): Promise<BackendMeeting> {
    const response = await apiClient.get(`/meetings/${meetingId}`);
    if (response.data?.success) {
      return response.data.meeting || response.data.data;
    }
    throw new Error(response.data?.error?.message || 'Failed to get meeting');
  }

  async getMyMeetings(params?: { status?: string; page?: number; limit?: number }): Promise<{ meetings: BackendMeeting[]; pagination?: BackendResponse<unknown>['pagination'] }> {
    const response = await apiClient.get('/meetings/my', { params });
    if (response.data?.success) {
      return {
        meetings: response.data.meetings || response.data.data || [],
        pagination: response.data.pagination
      };
    }
    throw new Error(response.data?.error?.message || 'Failed to get meetings');
  }

  async getActiveMeetings(): Promise<BackendMeeting[]> {
    const response = await apiClient.get('/meetings/active');
    if (response.data?.success) {
      return response.data.meetings || response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get active meetings');
  }

  async joinMeetingByAccessCode(accessCode: string): Promise<BackendMeeting> {
    const response = await apiClient.get(`/meetings/join/${accessCode}`);
    if (response.data?.success) {
      return response.data.meeting || response.data.data;
    }
    throw new Error(response.data?.error?.message || 'Failed to join meeting');
  }

  async updateMeetingParticipant(meetingId: string, userId: string, action: 'promote' | 'mute' | 'remove', payload?: Record<string, unknown>): Promise<void> {
    const response = await apiClient.put(`/meetings/${meetingId}/participant/${userId}`, { action, ...payload });
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to update participant');
    }
  }

  async updateMeetingSettings(meetingId: string, settings: Record<string, unknown>): Promise<Record<string, unknown>> {
    const response = await apiClient.put(`/meetings/${meetingId}/settings`, settings);
    if (response.data?.success) {
      return response.data.data || response.data.settings;
    }
    throw new Error(response.data?.error?.message || 'Failed to update meeting settings');
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await axios.get(`${API_BASE_URL.replace('/api', '')}/health`);
      return response.status === 200;
    } catch {
      return false;
    }
  }
}
