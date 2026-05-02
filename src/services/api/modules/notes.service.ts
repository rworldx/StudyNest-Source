import { apiClient } from '../client';
import type { BackendNote, BackendComment } from '../types/backend';
import type { BackendResponse } from '../types/common';

// ── Notes Service ───────────────────────────────────────────────────────────
const mapNote = (n: Partial<BackendNote> & { _id?: string }): BackendNote => ({
  ...n as BackendNote,
  id: n.id || n._id, // Defensive mapping for production 404 CastErrors
});

const mapComment = (c: Partial<BackendComment> & { _id?: string }): BackendComment => ({
  ...c as BackendComment,
  id: c.id || c._id, // Defensive mapping
});

export class NotesService {
  async getNotes(params?: {
    type?: 'accessible' | 'public' | 'my' | 'trending' | 'partner-notes';
    subject?: string;
    search?: string;
    tags?: string[];
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    cursor?: string;
  }): Promise<{ notes: BackendNote[]; pagination?: BackendResponse<void>['pagination'] }> {
    const query: Record<string, string | number> = {};
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          if (Array.isArray(value)) {
            query[key] = value.join(',');
          } else {
            query[key] = String(value);
          }
        }
      });
    }
    const response = await apiClient.get<BackendResponse<BackendNote[]>>('/notes', { params: query });
    const payload = response.data;
    if (payload?.success) {
      const notes = (payload.notes || payload.data || []).map(mapNote);
      return { notes, pagination: payload.pagination };
    }
    throw new Error(payload?.error?.message || 'Failed to get notes');
  }

  async getCommunityFeed(params?: { cursor?: string; limit?: number }): Promise<{ notes: BackendNote[]; pagination?: { nextCursor: string | null; hasMore: boolean } }> {
    const response = await apiClient.get<BackendResponse<{ notes: BackendNote[]; nextCursor: string | null }>>('/notes/feed', { params });
    const payload = response.data;
    if (payload?.success && payload.data) {
      return {
        notes: (payload.data.notes || []).map(mapNote),
        pagination: { nextCursor: payload.data.nextCursor, hasMore: !!payload.data.nextCursor }
      };
    }
    throw new Error(payload?.error?.message || 'Failed to get community feed');
  }

  async createNote(payload: {
    title: string;
    content: string;
    subject: string;
    visibility?: 'public' | 'partners' | 'only_me' | 'specific' | 'private' | string;
    allowedUserIds?: string[];
    tags?: string[];
    contentType?: 'markdown' | 'html' | 'text';
    attachments?: Array<{ name: string; url: string; type: string; size?: number; uploadedAt?: string }>;
    clientGeneratedId?: string;
  }): Promise<BackendNote> {
    const response = await apiClient.post<BackendResponse<BackendNote>>('/notes', payload);
    const body = response.data;
    if (body?.success && (body.note || body.data)) {
      return body.note || body.data || {} as BackendNote;
    }
    throw new Error(body?.error?.message || 'Failed to create note');
  }

  async getNoteById(id: string): Promise<BackendResponse<BackendNote>> {
    const response = await apiClient.get<BackendResponse<BackendNote>>(`/notes/${id}`);
    return response.data;
  }

  async getNote(noteId: string): Promise<BackendNote> {
    const response = await apiClient.get<BackendResponse<BackendNote>>(`/notes/${noteId}`);
    if (response.data?.success) {
      return response.data.note || response.data.data || {} as BackendNote;
    }
    throw new Error(response.data?.error?.message || 'Failed to get note');
  }

  async getNotePreview(id: string): Promise<BackendResponse<BackendNote>> {
    const response = await apiClient.get<BackendResponse<BackendNote>>(`/notes/${id}/preview`);
    return response.data;
  }

  async viewNote(noteId: string): Promise<{ viewCount: number }> {
    const response = await apiClient.post(`/notes/${noteId}/view`);
    if (response.data?.success) {
      return { viewCount: response.data.viewCount };
    }
    throw new Error(response.data?.error?.message || 'Failed to register view');
  }

  async deleteNote(noteId: string): Promise<void> {
    const response = await apiClient.delete(`/notes/${noteId}`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to delete note');
    }
  }

  // Comments
  async getComments(noteId: string): Promise<BackendComment[]> {
    const response = await apiClient.get<BackendResponse<BackendComment[]>>(`/notes/${noteId}/comments`);
    if (response.data?.success) {
      const list = response.data.comments || response.data.data || [];
      return list.map(mapComment);
    }
    throw new Error(response.data?.error?.message || 'Failed to get comments');
  }

  async addComment(noteId: string, content: string): Promise<BackendComment> {
    const response = await apiClient.post<BackendResponse<BackendComment>>(`/notes/${noteId}/comments`, { content });
    if (response.data?.success && response.data.comment) {
      return response.data.comment;
    }
    throw new Error(response.data?.error?.message || 'Failed to add comment');
  }

  async replyToComment(commentId: string, content: string): Promise<BackendComment> {
    const response = await apiClient.post<BackendResponse<BackendComment>>(`/comments/${commentId}/reply`, { content });
    if (response.data?.success && response.data.data) {
      return response.data.data;
    }
    throw new Error(response.data?.error?.message || 'Failed to reply to comment');
  }

  async likeComment(commentId: string): Promise<{ liked: boolean; likeCount: number }> {
    const response = await apiClient.put(`/comments/${commentId}/like`);
    if (response.data?.success) {
      return { liked: !!response.data.liked, likeCount: response.data.likeCount ?? 0 };
    }
    throw new Error(response.data?.error?.message || 'Failed to like comment');
  }

  // Likes
  async likeNote(noteId: string): Promise<{ liked: boolean; likeCount: number }> {
    const response = await apiClient.post(`/notes/${noteId}/like`);
    if (response.data?.success) {
      return { liked: !!response.data.liked, likeCount: response.data.likeCount ?? 0 };
    }
    throw new Error(response.data?.error?.message || 'Failed to like note');
  }

  async getNoteLikes(noteId: string): Promise<{ likeCount: number; likes: Array<{ user: import('../types/backend').BackendUser; likedAt: string }> }> {
    const response = await apiClient.get<BackendResponse<{ likeCount: number; likes: Array<{ user: import('../types/backend').BackendUser; likedAt: string }> }>>(`/notes/${noteId}/likes`);
    if (response.data?.success && response.data.data) {
      return { likeCount: Number(response.data.data.likeCount || 0), likes: response.data.data.likes || [] };
    }
    throw new Error(response.data?.error?.message || 'Failed to get note likes');
  }

  // Saves
  async saveNote(noteId: string): Promise<void> {
    const response = await apiClient.post(`/notes/${noteId}/save`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to save note');
    }
  }

  async unsaveNote(noteId: string): Promise<void> {
    const response = await apiClient.delete(`/notes/${noteId}/save`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to unsave note');
    }
  }

  async getSavedNotes(): Promise<BackendNote[]> {
    const response = await apiClient.get<BackendResponse<BackendNote[]>>('/notes/saved/list');
    if (response.data?.success) {
      return response.data.notes || response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get saved notes');
  }
}
