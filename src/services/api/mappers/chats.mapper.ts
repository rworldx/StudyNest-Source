import type { Chat, Message } from '../../../types';
import type { BackendUser, BackendChat, BackendMessage } from '../types/backend';

export function transformChat(chat: BackendChat): Chat {
  const participants = Array.isArray(chat.participants) ? chat.participants : [];
  return {
    id: chat._id || chat.id || '',
    type: (chat.type === 'direct' ? 'individual' : chat.type) as 'individual' | 'group' || 'individual',
    name: chat.name,
    participants: participants.map((p: string | BackendUser) => typeof p === 'string' ? p : (p._id || p.id || '')),
    participantNames: participants.map((p) => typeof p === 'string' ? 'User' : String(p?.nickname || p?.username || 'User')),
    participantAvatars: participants.map((p) => typeof p === 'string' ? '' : String(p?.profileImage || p?.avatar || '')),
    participantUsernames: participants.map((p) => typeof p === 'string' ? '' : String(p?.username || '')),
    lastMessage: chat.lastMessage ? {
      id: chat.lastMessage._id || chat.lastMessage.id || '',
      content: chat.lastMessage.content,
      timestamp: new Date(chat.lastMessage.createdAt || chat.lastMessage.timestamp || 0),
      sender: {
        id: chat.lastMessage.sender?._id || chat.lastMessage.senderId || 'unknown',
        username: chat.lastMessage.sender?.username || chat.lastMessage.senderName || 'Unknown',
        nickname: chat.lastMessage.sender?.nickname,
        avatar: chat.lastMessage.sender?.profileImage || chat.lastMessage.senderAvatar || '',
      },
      type: (chat.lastMessage.type as 'text' | 'file' | 'voice' | 'ai' | 'system') || 'text',
      meta: chat.lastMessage.meta,
      status: 'sent',
    } : undefined,
    unreadCount: chat.unreadCount || 0,
    isOnline: !!chat.isOnline,
    admins: Array.isArray(chat.admins) ? chat.admins.map((a) => (typeof a === 'object' ? (a?._id || a?.id || '') : a)) : undefined,
    createdBy: typeof chat.createdBy === 'object' ? (chat.createdBy?._id || chat.createdBy?.id) : chat.createdBy,
    description: chat.description,
    avatarUrl: chat.avatarUrl,
  };
}

export function transformMessage(msg: BackendMessage): Message {
  return {
    id: msg._id || msg.id || '',
    content: msg.content,
    timestamp: new Date(msg.createdAt || msg.timestamp || 0),
    sender: {
      id: msg.sender?._id || msg.senderId || 'unknown',
      username: msg.sender?.username || msg.senderName || 'Unknown',
      nickname: msg.sender?.nickname,
      avatar: msg.sender?.profileImage || msg.senderAvatar || '',
    },
    type: (msg.type as 'text' | 'file' | 'voice' | 'ai' | 'system') || 'text',
    subtype: msg.subtype,
    meta: msg.meta,
    status: msg.isRead ? 'read' : 'delivered',
  };
}
