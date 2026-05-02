import { apiClient } from '../client';
import type { BackendUser, BackendPartnerRequest } from '../types/backend';
import type { BackendResponse } from '../types/common';

// ── Partners Service ────────────────────────────────────────────────────────

export class PartnersService {
  async sendPartnerRequest(receiverId: string, message?: string): Promise<void> {
    const response = await apiClient.post('/partners/request', { receiverId, message });
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to send partner request');
    }
  }

  async cancelPartnerRequest(receiverId: string): Promise<void> {
    const response = await apiClient.post('/partners/request/cancel', { receiverId });
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to cancel partner request');
    }
  }

  async respondToPartnerRequest(requestId: string, action: 'accept' | 'reject'): Promise<BackendResponse<{ conversationId?: string }>> {
    const status = action === 'accept' ? 'accepted' : 'rejected';
    const response = await apiClient.put<BackendResponse<{ conversationId?: string }>>(`/partners/request/${requestId}`, { status });
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to respond to partner request');
    }
    return response.data;
  }

  async getPartnerRequests(): Promise<BackendPartnerRequest[]> {
    const response = await apiClient.get<BackendResponse<BackendPartnerRequest[]>>('/partners/requests');
    if (response.data?.success) {
      return response.data.partners || response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get partner requests');
  }

  async getPartners(): Promise<{ partners: BackendUser[]; count: number }> {
    const response = await apiClient.get<BackendResponse<BackendUser[]>>('/partners/my-partners');
    if (response.data.success) {
      const list = response.data.partners || response.data.data || [];
      return { partners: list, count: response.data.count ?? list.length };
    }
    throw new Error(response.data.error?.message || 'Failed to get partners');
  }

  async blockUser(targetUserId: string): Promise<void> {
    const response = await apiClient.post('/partners/block', { targetUserId });
    if (!response.data?.success) throw new Error(response.data?.error?.message || 'Failed to block user');
  }

  async unblockUser(targetUserId: string): Promise<void> {
    const response = await apiClient.post('/partners/unblock', { targetUserId });
    if (!response.data?.success) throw new Error(response.data?.error?.message || 'Failed to unblock user');
  }

  async reportUser(targetUserId: string, reason: string, details?: string): Promise<void> {
    const response = await apiClient.post('/partners/report', { targetUserId, reason, details });
    if (!response.data?.success) throw new Error(response.data?.error?.message || 'Failed to report user');
  }

  async removePartner(partnerUserId: string): Promise<void> {
    const response = await apiClient.delete(`/partners/${partnerUserId}`);
    if (!response.data?.success) throw new Error(response.data?.error?.message || 'Failed to remove partner');
  }

  async discoverPartners(params?: { page?: number; limit?: number; subjects?: string[]; learningStyle?: string; level?: string; isOnline?: boolean; online?: string; day?: string; time?: string; country?: string; institution?: string; search?: string; cursor?: string }): Promise<{ partners: BackendUser[]; pagination?: BackendResponse<unknown>['pagination'] }> {
    const query: Record<string, string | number> = {};
    if (params?.page) query.page = params.page;
    if (params?.limit) query.limit = params.limit;
    if (params?.subjects?.length) query.subjects = params.subjects.join(',');
    if (params?.learningStyle) query.learningStyle = params.learningStyle;
    if (params?.level) query.level = params.level;
    if (typeof params?.isOnline === 'boolean') query.isOnline = String(params.isOnline);
    if (params?.online) query.online = params.online;
    if (params?.day) query.day = params.day;
    if (params?.time) query.time = params.time;
    if (params?.country) query.country = params.country;
    if (params?.institution) query.institution = params.institution;
    if (params?.search) query.search = params.search;
    if (params?.cursor) query.cursor = params.cursor;
    const response = await apiClient.get<BackendResponse<BackendUser[]>>('/partners/discover', { params: query });
    if (response.data?.success) {
      return { partners: response.data.partners || [], pagination: response.data.pagination };
    }
    throw new Error(response.data?.error?.message || 'Failed to discover partners');
  }
}
