import { User } from './user';

// ── Chat status & messaging types ──

export type ChatStatusReason = 'ok' | 'not_partners' | 'blocked';

export interface ChatStatus {
  canSend: boolean;
  reason?: ChatStatusReason;
  isBlockedByMe?: boolean;
}

export type InviteKind = 'room' | 'session' | 'note';

export interface InviteMeta {
  kind: InviteKind;
  entityId: string;
  title?: string;
  previewSnippet?: string;
  previewSubject?: string;
  conversationId?: string;
  invitedUserId?: string;
  createdBy?: string;
}

export interface GroupMember {
  id: string;
  username: string;
  nickname?: string;
  avatar?: string;
}

export type Participant = string | GroupMember;

export interface SessionListItem {
  id: string;
  title: string;
  subject?: string;
  startTime: string;
  participants?: unknown[];
  maxParticipants?: number;
}

export type IdLike = string | { id?: string; _id?: string };

// ── Core types ──

export interface Message {
  id: string;
  content: string;
  text?: string; // Optional alias for content
  timestamp: Date | string;
  sender?: {
    id: string;
    username: string;
    nickname?: string;
    avatar: string;
  };
  type: 'text' | 'file' | 'voice' | 'ai' | 'system' | 'session_invite' | 'room_invite' | 'image';
  subtype?: string;
  meta?: Record<string, unknown>;
  metadata?: {
    fileUrl?: string;
    fileName?: string;
    fileSize?: number;
    fileType?: string;
    imageUrl?: string;
    thumbnail?: string;
    duration?: number;
    transcript?: string;
    aiContext?: string;
  };
  reactions?: Record<string, string[]>;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  // Legacy fields for backward compatibility
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  fileUrl?: string;
  fileName?: string;
  voiceDuration?: number;
  isRead?: boolean;
  imageUrl?: string; // For AI-generated images (Nano Banana)
  isDemo?: boolean; // For deterministic demo responses
}

export interface Chat {
  id: string;
  type: 'individual' | 'group';
  name?: string; // For group chats
  participants: (User | string)[]; // User objects or IDs
  participantNames: string[];
  participantAvatars: string[];
  participantUsernames?: string[];
  lastMessage?: Message;
  unreadCount: number;
  isOnline?: boolean;
  isTyping?: boolean; // Real-time typing status
  // Group metadata (optional for direct chats)
  admins?: string[];
  createdBy?: string;
  description?: string;
  avatarUrl?: string;
  lastActivity?: string | Date;
  directKey?: string;
  userSettings?: {
    isArchived?: boolean;
    isPinned?: boolean;
    isMuted?: boolean;
    category?: 'general' | 'study' | 'personal' | 'work';
  };
}

export interface Room {
  id: string;
  name: string;
  hostId: string;
  participants: string[];
  isActive: boolean;
  createdAt: Date;
  sessionId?: string;
}

export interface ConversationDetails extends Omit<Chat, 'admins' | 'participants'> {
  description?: string;
  avatarUrl?: string;
  admins?: IdLike[];
  participants: Participant[];
}
