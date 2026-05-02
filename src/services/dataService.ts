import { BackendUser, BackendMessage, BackendSession, BackendNote, BackendResponse, apiService } from './api';
import { StudySession, Message, Chat, PartnerRequest, Note, User } from '../types';
import { normalizeBackendUser } from './api/mappers/users.mapper';
import { transformSession } from './api/mappers/sessions.mapper';
import { transformChat, transformMessage } from './api/mappers/chats.mapper';
import { transformNote, mapAttachmentsToMedia, buildAttachmentsPayload } from './api/mappers/notes.mapper';

/**
 * Data service facade — delegates to apiService for HTTP, mappers for transforms.
 */
class DataService {
  private transformUser(user: BackendUser): User {
    return normalizeBackendUser(user);
  }

  // ── Users ──

  async getUsers(filters?: {
    subjects?: string[];
    level?: string;
    studyStyle?: string;
    availability?: { day: string; time: string };
    country?: string;
  }): Promise<User[]> {
    try {
      const params: Record<string, string> = {};
      if (filters?.subjects?.length) params.subjects = filters.subjects.join(',');
      if (filters?.level) params.level = filters.level;
      if (filters?.studyStyle) params.studyStyle = filters.studyStyle;
      if (filters?.country) params.country = filters.country;
      const rawUsers = await apiService.searchUsers(params);
      return rawUsers.map(user => this.transformUser(user));
    } catch {
      console.error('Failed to fetch users');
      return [];
    }
  }

  async discoverPartners(params?: {
    page?: number;
    limit?: number;
    subjects?: string[];
    learningStyle?: string;
    country?: string;
    institution?: string;
    search?: string;
  }): Promise<{ partners: User[]; pagination?: BackendResponse<unknown>['pagination'] }> {
    try {
      const { partners, pagination } = await apiService.discoverPartners(params);
      const mapped = (partners || []).map(u => this.transformUser(u));
      if (!mapped.length) {
        const fallback = await this.getUsers({
          subjects: params?.subjects,
          studyStyle: params?.learningStyle,
          country: params?.country,
        } as User);
        return { partners: fallback, pagination };
      }
      return { partners: mapped, pagination };
    } catch {
      console.error('Failed to discover partners');
      return { partners: [], pagination: { page: 1, total: 0, limit: 10, hasMore: false, nextCursor: null } };
    }
  }

  async getUserById(id: string): Promise<User | null> {
    try {
      const rawUser = await apiService.getUserById(id);
      return this.transformUser(rawUser);
    } catch {
      console.error(`Failed to fetch user ${id}`);
      return null;
    }
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    try {
      const backendUpdates: Partial<BackendUser> = { ...updates } as Partial<BackendUser>;
      if (updates.location && typeof updates.location === 'string') {
        backendUpdates.location = { country: updates.location, city: '' };
      }
      const rawUser = await apiService.updateProfile(backendUpdates);
      return this.transformUser(rawUser);
    } catch {
      console.error(`Failed to update user ${id}`);
      return null;
    }
  }

  // ── Sessions ──

  async getSessions(filters?: {
    type?: 'available' | 'my' | 'joined';
    status?: 'my';
    subject?: string;
    date?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{ sessions: StudySession[]; pagination?: Record<string, unknown> }> {
    try {
      const params: Record<string, unknown> = {};
      if (filters?.type) params.type = filters.type;
      if (filters?.status) params.status = filters.status;
      if (filters?.subject) params.subject = filters.subject;
      if (filters?.cursor) params.cursor = filters.cursor;
      if (filters?.limit) params.limit = filters.limit;
      const { data, pagination } = await apiService.getSessions(params);
      const sessions = Array.isArray(data) ? data.map(session => transformSession(session)) : [];
      return {
        sessions,
        pagination: pagination || { hasMore: false, nextCursor: null, totalCount: 0 }
      };
    } catch {
      console.error('Failed to fetch sessions');
      return { sessions: [], pagination: { hasMore: false, nextCursor: null, totalCount: 0 } };
    }
  }

  async createSession(sessionData: Partial<BackendSession>): Promise<StudySession | null> {
    try {
      const rawSession = await apiService.createSession(sessionData);
      return transformSession(rawSession);
    } catch (error) {
      console.error('Failed to create session:', error);
      return null;
    }
  }

  async joinSession(sessionId: string): Promise<boolean> {
    try { await apiService.joinSession(sessionId); return true; }
    catch { console.error(`Failed to join session ${sessionId}`); return false; }
  }

  async deleteSession(sessionId: string): Promise<boolean> {
    try { await apiService.deleteSession(sessionId); return true; }
    catch { console.error(`Failed to delete session ${sessionId}`); return false; }
  }

  async leaveSession(sessionId: string): Promise<boolean> {
    try { await apiService.leaveSession(sessionId); return true; }
    catch { console.error(`Failed to leave session ${sessionId}`); return false; }
  }

  async cancelSession(sessionId: string): Promise<boolean> {
    try { await apiService.cancelSession(sessionId); return true; }
    catch { console.error(`Failed to cancel session ${sessionId}`); return false; }
  }

  // ── Chats & Messages ──

  async getChats(): Promise<Chat[]> {
    try {
      const rawChats = await apiService.getConversations();
      return rawChats.map(chat => transformChat(chat));
    } catch { console.error('Failed to fetch chats'); return []; }
  }

  async getArchivedChats(): Promise<Chat[]> {
    try {
      const rawChats = await apiService.getArchivedConversations();
      return rawChats.map(chat => transformChat(chat));
    } catch { console.error('Failed to fetch archived chats'); return []; }
  }

  async getPartners(): Promise<User[]> {
    try {
      const raw = await apiService.getPartners();
      const partnersList: BackendUser[] = Array.isArray(raw) ? raw : (raw as { partners?: BackendUser[] })?.partners || [];
      return partnersList.map((u) => this.transformUser(u));
    } catch { console.error('Failed to fetch partners'); return []; }
  }

  async getMessages(chatId: string, page: number = 1, limit: number = 50): Promise<{
    messages: Message[];
    hasMore: boolean;
    total: number;
  }> {
    try {
      const rawMessages = await apiService.getMessages(chatId, { page, limit });
      const messages: Message[] = (rawMessages as BackendMessage[]).map(msg => transformMessage(msg));
      const hasMore = rawMessages.length === limit;
      const total = rawMessages.length;
      return { messages, hasMore, total };
    } catch {
      console.error(`Failed to fetch messages for chat ${chatId}`);
      return { messages: [], hasMore: false, total: 0 };
    }
  }

  async sendMessage(chatId: string, content: string, type: 'text' | 'file' | 'voice' | 'ai' | 'system' | 'session_invite' | 'room_invite' | 'image' = 'text', subtype?: string, meta?: Record<string, unknown>): Promise<Message | null> {
    try {
      const resp = await apiService.sendMessage(chatId, content, type, subtype, meta);
      const rawMessage = resp as unknown as BackendMessage;
      const message = transformMessage(rawMessage);
      // Override status — just sent
      message.status = 'sent';
      // Map subtype and meta if they exist in the response
      if (rawMessage.subtype) (message as Message & { subtype?: string }).subtype = rawMessage.subtype;
      if (rawMessage.meta) (message as Message & { meta?: Record<string, unknown> }).meta = rawMessage.meta;
      return message;
    } catch {
      console.error(`Failed to send message to chat ${chatId}`);
      return null;
    }
  }

  // ── Notes ──

  async getNotes(page: number = 1, limit: number = 20, cursor?: string, type: 'accessible' | 'public' | 'my' | 'partner-notes' | 'trending' = 'accessible'): Promise<{
    notes: Note[];
    hasMore: boolean;
    total: number;
    cursor?: string | null;
  }> {
    try {
      const { notes: rawNotes, pagination } = await apiService.getNotes({ type, page, limit, cursor });
      const notes: Note[] = (rawNotes || []).map((n: BackendNote) => transformNote(n));
      const total = pagination?.total ?? notes.length;
      const hasMore = Boolean(pagination?.hasMore);
      const nextCursor = pagination?.nextCursor ?? null;
      return { notes, hasMore, total, cursor: nextCursor };
    } catch {
      console.error('Failed to fetch notes');
      return { notes: [], hasMore: false, total: 0, cursor: null };
    }
  }

  async createNote(noteData: Omit<Note, 'id' | 'timestamp'>): Promise<Note | null> {
    try {
      const payload: {
        title: string;
        content: string;
        subject: string;
        visibility?: 'public' | 'partners' | 'only_me' | 'specific' | string;
        allowedUserIds?: string[];
        tags?: string[];
        contentType?: 'text' | 'markdown' | 'html';
        attachments?: Array<{ name: string; url: string; type: 'image' | 'document' | 'video' | 'audio' | 'other'; size: number; uploadedAt?: string }>;
      } = {
        title: (noteData.content || '').slice(0, 60) || 'Media',
        content: noteData.content || '​',
        subject: 'Other',
        visibility: (noteData.visibility as string) === 'private' ? 'only_me' : noteData.visibility,
        tags: [],
        contentType: 'text' as const,
      };

      if (payload.visibility === 'specific' && ((noteData as Record<string, unknown>).specificUsers as string[])?.length) {
        payload.allowedUserIds = (noteData as Record<string, unknown>).specificUsers as string[];
      }

      const attachments = buildAttachmentsPayload(noteData as {
        mediaUrl?: string;
        mediaType?: string;
        mediaUrls?: (string | undefined)[];
        mediaTypes?: (string | undefined)[];
      });
      if (attachments.length > 0) payload.attachments = attachments;

      const created = await apiService.createNote(payload);
      const { mediaUrls, mediaTypes } = mapAttachmentsToMedia(created.attachments);
      const firstMediaType = mediaTypes[0] as 'photo' | 'video' | 'document' | undefined;

      const authorId: string = typeof created.author === 'object' ? (created.author?._id || created.author?.id || '') : (created.author || noteData.userId || '');
      const authorNickname: string = typeof created.author === 'object' ? (created.author?.nickname || created.author?.username || 'User') : (noteData.userName || 'User');
      const authorAvatar: string = typeof created.author === 'object' ? (created.author?.profileImage || created.author?.avatar || '') : (noteData.userAvatar || '');

      const note: Note = {
        id: created._id || created.id || '',
        userId: authorId,
        userName: authorNickname,
        userAvatar: authorAvatar,
        content: created.content,
        mediaUrl: mediaUrls[0] || noteData.mediaUrl,
        mediaType: firstMediaType || noteData.mediaType,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaTypes: mediaTypes.length > 0 ? mediaTypes : undefined,
        timestamp: new Date(created.createdAt || Date.now()),
        isViewed: false,
        visibility: noteData.visibility,
        specificUsers: noteData.specificUsers,
      };
      return note;
    } catch (error: unknown) {
      console.error('Failed to create note');
      throw error;
    }
  }

  // ── Partner Requests ──

  async getPartnerRequests(): Promise<PartnerRequest[]> {
    try {
      const rawRequests = await apiService.getPartnerRequests();
      const requests: PartnerRequest[] = rawRequests.map(req => {
        const sender = typeof req.sender === 'object' ? req.sender : null;
        const receiver = typeof req.receiver === 'object' ? req.receiver : null;
        return {
          id: req._id || req.id,
          senderId: req.senderId || sender?._id,
          senderName: req.senderName || sender?.nickname || sender?.username,
          senderUsername: req.senderUsername || sender?.username,
          senderAvatar: req.senderAvatar || sender?.avatar,
          receiverId: req.receiverId || receiver?._id,
          receiverName: req.receiverName || receiver?.username,
          message: req.message || '',
          status: req.status || 'pending',
          timestamp: new Date(req.createdAt || req.timestamp),
        } as PartnerRequest;
      });
      return requests;
    } catch { console.error('Failed to fetch partner requests'); return []; }
  }

  async sendPartnerRequest(targetUserId: string, message?: string): Promise<boolean> {
    try { await apiService.sendPartnerRequest(targetUserId, message); return true; }
    catch { console.error(`Failed to send partner request to ${targetUserId}`); return false; }
  }

  async respondToPartnerRequest(requestId: string, action: 'accept' | 'reject'): Promise<boolean> {
    try { await apiService.respondToPartnerRequest(requestId, action); return true; }
    catch { console.error(`Failed to ${action} partner request ${requestId}`); return false; }
  }

  // ── Conversations / Groups ──

  async createConversation(
    participantIds: string[],
    type: 'individual' | 'group' = 'individual',
    name?: string,
    options?: { description?: string; avatarUrl?: string }
  ): Promise<Chat | null> {
    try {
      const rawChat = await apiService.createConversation(participantIds, type, name, options);
      return transformChat(rawChat);
    } catch { console.error('Failed to create conversation'); return null; }
  }

  async getConversation(conversationId: string): Promise<Chat | null> {
    try { return transformChat(await apiService.getConversation(conversationId)); }
    catch { console.error('Failed to get conversation'); return null; }
  }

  async addGroupMembers(conversationId: string, memberIds: string[]): Promise<Chat | null> {
    try { return transformChat(await apiService.addGroupMembers(conversationId, memberIds)); }
    catch { console.error('Failed to add group members'); return null; }
  }

  async removeGroupMember(conversationId: string, userId: string): Promise<Chat | null> {
    try { return transformChat(await apiService.removeGroupMember(conversationId, userId)); }
    catch { console.error('Failed to remove group member'); return null; }
  }

  async setGroupAdmin(conversationId: string, userId: string, isAdmin: boolean): Promise<Chat | null> {
    try { return transformChat(await apiService.setAdmin(conversationId, userId, isAdmin)); }
    catch { console.error('Failed to update admin'); return null; }
  }

  async updateGroupInfo(conversationId: string, updates: { name?: string; description?: string; avatarUrl?: string }): Promise<Chat | null> {
    try { return transformChat(await apiService.updateGroupInfo(conversationId, updates)); }
    catch { console.error('Failed to update group info'); return null; }
  }

  async leaveGroup(conversationId: string): Promise<boolean> {
    try { await apiService.leaveGroup(conversationId); return true; }
    catch { console.error('Failed to leave group'); return false; }
  }

  async deleteGroup(conversationId: string): Promise<boolean> {
    try { await apiService.deleteGroup(conversationId); return true; }
    catch { console.error('Failed to delete group'); return false; }
  }

  async healthCheck(): Promise<boolean> {
    try { return await apiService.healthCheck(); }
    catch { console.error('Health check failed'); return false; }
  }
}

// Export singleton instance
export const dataService = new DataService();
