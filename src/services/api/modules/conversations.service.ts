import { apiClient } from '../client';
import type { BackendChat } from '../types/backend';
import type { BackendResponse } from '../types/common';
import type { Message, Chat } from '../types/conversations';

// ── Conversations Service ───────────────────────────────────────────────────

export class ConversationsService {
  async getConversations(): Promise<Chat[]> {
    const response = await apiClient.get('/conversations');
    if (response.data?.success) {
      return response.data.conversations || response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get conversations');
  }

  async getConversationStatus(conversationId: string): Promise<{ canSend: boolean; reason: 'ok' | 'blocked' | 'not_partners'; isPartner: boolean; isBlockedByMe: boolean; hasBlockedMe: boolean }> {
    const response = await apiClient.get(`/conversations/${conversationId}/status`);
    if (response.data?.success) {
      return response.data;
    }
    throw new Error(response.data?.error?.message || 'Failed to get conversation status');
  }

  async getMessages(conversationId: string, params?: { limit?: number; page?: number }): Promise<Message[]> {
    const response = await apiClient.get(`/conversations/${conversationId}/messages`, { params });
    if (response.data?.success) {
      return response.data.messages || response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get messages');
  }

  async sendMessage(conversationId: string, content: string, type: 'text' | 'file' | 'voice' | 'ai' | 'system' | 'session_invite' | 'room_invite' | 'image' = 'text', subtype?: string, meta?: Record<string, unknown>): Promise<Message> {
    const response = await apiClient.post(`/conversations/${conversationId}/messages`, { content, type, subtype, meta });
    if (response.data?.success) {
      return response.data.message || response.data.data;
    }
    throw new Error(response.data?.error?.message || 'Failed to send message');
  }

  async shareNote(conversationId: string, noteId: string, noteTitle: string, url: string, content: string = ''): Promise<Message> {
    return this.sendMessage(conversationId, content, 'system', 'invite', { kind: 'note', entityId: noteId, title: noteTitle, url });
  }

  async shareSession(conversationId: string, sessionId: string, sessionTitle: string, url: string, content: string = ''): Promise<Message> {
    return this.sendMessage(conversationId, content, 'system', 'invite', { kind: 'session', entityId: sessionId, title: sessionTitle, url });
  }

  async createConversation(
    participantIds: string[],
    type: 'individual' | 'group' = 'individual',
    name?: string,
    options?: { description?: string; avatarUrl?: string }
  ): Promise<BackendChat> {
    const isDirect = type === 'individual' && participantIds.length === 1;
    const payload: Record<string, unknown> = isDirect
      ? { participantId: participantIds[0], type: 'direct' }
      : { participantIds, type: 'group', name, description: options?.description, avatarUrl: options?.avatarUrl };
    const response = await apiClient.post<BackendResponse<BackendChat>>('/conversations', payload);
    if (response.data?.success) {
      return response.data.conversation || response.data.data || {} as BackendChat;
    }
    throw new Error(response.data?.error?.message || 'Failed to create conversation');
  }

  async getOrCreateDirectConversation(userId: string): Promise<BackendChat> {
    const response = await apiClient.post<BackendResponse<BackendChat>>('/conversations/direct', { userId });
    if (response.data.success) {
      return response.data.data || response.data.conversation || {} as BackendChat;
    }
    throw new Error(response.data.error?.message || 'Failed to get direct conversation');
  }

  // Group management
  async getConversation(conversationId: string): Promise<BackendChat> {
    const response = await apiClient.get<BackendResponse<BackendChat>>(`/conversations/${conversationId}`);
    if (response.data?.success) {
      return response.data.conversation || response.data.data || {} as BackendChat;
    }
    throw new Error(response.data?.error?.message || 'Failed to get conversation');
  }

  async addGroupMembers(conversationId: string, memberIds: string[]): Promise<BackendChat> {
    const response = await apiClient.post<BackendResponse<BackendChat>>(`/conversations/${conversationId}/members`, { memberIds });
    if (response.data?.success) {
      return response.data.conversation || response.data.data || {} as BackendChat;
    }
    throw new Error(response.data?.error?.message || 'Failed to add members');
  }

  async removeGroupMember(conversationId: string, userId: string): Promise<BackendChat> {
    const response = await apiClient.delete<BackendResponse<BackendChat>>(`/conversations/${conversationId}/members/${userId}`);
    if (response.data?.success) {
      return response.data.conversation || response.data.data || {} as BackendChat;
    }
    throw new Error(response.data?.error?.message || 'Failed to remove member');
  }

  async setAdmin(conversationId: string, userId: string, isAdmin: boolean): Promise<BackendChat> {
    const response = await apiClient.put<BackendResponse<BackendChat>>(`/conversations/${conversationId}/members/${userId}/admin`, { isAdmin });
    if (response.data?.success) {
      return response.data.conversation || response.data.data || {} as BackendChat;
    }
    throw new Error(response.data?.error?.message || 'Failed to update admin');
  }

  async updateGroupInfo(conversationId: string, updates: { name?: string; description?: string; avatarUrl?: string }): Promise<BackendChat> {
    const response = await apiClient.put<BackendResponse<BackendChat>>(`/conversations/${conversationId}`, updates);
    if (response.data?.success) {
      return response.data.conversation || response.data.data || {} as BackendChat;
    }
    throw new Error(response.data?.error?.message || 'Failed to update group');
  }

  async leaveGroup(conversationId: string): Promise<void> {
    const response = await apiClient.post(`/conversations/${conversationId}/leave`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to leave group');
    }
  }

  async deleteGroup(conversationId: string): Promise<void> {
    const response = await apiClient.delete(`/conversations/${conversationId}`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to delete group');
    }
  }

  // Conversation management
  async markAllConversationsRead(): Promise<{ modifiedCount: number }> {
    const response = await apiClient.put('/conversations/mark-all-read');
    if (response.data?.success) {
      return response.data.data || { modifiedCount: 0 };
    }
    throw new Error(response.data?.error?.message || 'Failed to mark all as read');
  }

  async archiveAllConversations(inactiveDays: number = 30): Promise<{ archivedCount: number }> {
    const response = await apiClient.put('/conversations/archive-all', { inactiveDays });
    if (response.data?.success) {
      return response.data.data || { archivedCount: 0 };
    }
    throw new Error(response.data?.error?.message || 'Failed to archive conversations');
  }

  async getArchivedConversations(): Promise<Chat[]> {
    const response = await apiClient.get('/conversations/archived');
    if (response.data?.success) {
      return response.data.conversations || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get archived conversations');
  }

  async getConversationsWithSettings(includeArchived: boolean = false): Promise<Chat[]> {
    const response = await apiClient.get('/conversations/with-settings', {
      params: { includeArchived: includeArchived.toString() }
    });
    if (response.data?.success) {
      return response.data.conversations || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get conversations with settings');
  }

  async updateConversationSettings(
    conversationId: string,
    settings: {
      isArchived?: boolean;
      isHidden?: boolean;
      isPinned?: boolean;
      isMuted?: boolean;
      category?: 'general' | 'study' | 'personal' | 'work';
    }
  ): Promise<Record<string, unknown>> {
    const response = await apiClient.put<BackendResponse<Record<string, unknown>>>(`/conversations/${conversationId}/settings`, settings);
    if (response.data?.success) {
      return (response.data.data?.settings as Record<string, unknown>) || {};
    }
    throw new Error(response.data?.error?.message || 'Failed to update conversation settings');
  }
}
