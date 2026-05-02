import type { User } from '../../../types';
import { apiClient } from '../client';
import { normalizeBackendUser } from '../mappers/users.mapper';

// ── Uploads Service ─────────────────────────────────────────────────────────

export class UploadsService {
  async uploadGroupAvatar(formData: FormData): Promise<{ url: string }> {
    const response = await apiClient.post('/conversations/upload-avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (response.data?.success && response.data?.url) {
      return { url: response.data.url };
    }
    throw new Error(response.data?.error?.message || 'Failed to upload image');
  }

  async uploadUserAvatar(formData: FormData): Promise<{ url: string; user?: User; publicId?: string }> {
    const response = await apiClient.post('/users/upload-avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (response.data?.success && (response.data.imageUrl || response.data.url)) {
      const url = response.data.imageUrl || response.data.url;
      const publicId = response.data.publicId as string | undefined;
      let normalizedUser: User | undefined = undefined;
      if (response.data.user) {
        normalizedUser = normalizeBackendUser(response.data.user);
        localStorage.setItem('studynest_user', JSON.stringify(normalizedUser));
      }
      return { url, user: normalizedUser, publicId };
    }
    throw new Error(response.data?.error?.message || 'Failed to upload avatar');
  }

  async uploadNoteAttachment(formData: FormData): Promise<{ url: string; type: string; name: string; size: number }> {
    const response = await apiClient.post('/notes/upload-attachment', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (response.data?.success && response.data?.attachment) {
      return response.data.attachment;
    }
    throw new Error(response.data?.error?.message || 'Failed to upload attachment');
  }

  async uploadConversationMedia(conversationId: string, formData: FormData): Promise<{ url: string; publicId?: string; resourceType?: string }> {
    const response = await apiClient.post(`/conversations/${conversationId}/upload-media`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    if (response.data?.success && response.data?.url) {
      return { url: response.data.url, publicId: response.data.publicId, resourceType: response.data.resourceType };
    }
    throw new Error(response.data?.error?.message || 'Failed to upload media');
  }
}
