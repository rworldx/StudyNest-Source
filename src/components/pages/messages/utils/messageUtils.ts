import { Chat, Message, User } from '../../../../types';

/**
 * Normalizes an ID for safe comparison or storage (Issue C)
 */
export const normalizeId = (v: unknown): string => {
  if (!v) return '';
  if (typeof v === 'string') return v;
  const obj = v as Record<string, unknown>;
  return String(obj?._id ?? obj?.id ?? v ?? '');
};

/**
 * Helper to safely get a translation or fallback
 */
export const safeT = (t: (key: string) => string, key: string, fallback: string): string => {
  const val = t(key);
  return val && val !== key ? val : fallback;
};

/**
 * Consistent way to get sender ID from message (Issue D)
 */
export const getSenderId = (msg: Message | null | undefined): string => {
  if (!msg) return '';
  return normalizeId(msg.sender) || normalizeId(msg.senderId as unknown) || '';
};

/**
 * Robust check if a message is from the current user
 */
export const isFromMe = (message: Message | null | undefined, user: User | null | undefined): boolean => {
  const myId = normalizeId(user?.id) || normalizeId(user as unknown);
  if (!myId || !message) return false;
  return getSenderId(message) === myId;
};

/**
 * Helper to safely convert message content to string
 */
export const toMessageText = (content: unknown): string => {
  if (content == null) return '';
  if (typeof content === 'string') return content;
  if (typeof content === 'number' || typeof content === 'boolean') return String(content);

  // Common backend shapes
  if (typeof content === 'object') {
    const obj = content as Record<string, unknown>;
    if (typeof obj.text === 'string') return obj.text;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.content === 'string') return obj.content;
  }

  try {
    return JSON.stringify(content);
  } catch {
    return String(content);
  }
};

/**
 * Helper to check if a string looks like a translation key (e.g. "messages.error.not_found")
 */
export const looksLikeKey = (s: string) => {
  return /^[a-zA-Z0-9_.-]+$/.test(s) && s.includes('.');
};

/**
 * Helper to group consecutive messages from the same sender within 15 minutes
 */
export const groupMessages = (messages: Message[]) => {
  const groups: {
    senderId: string;
    messages: Message[];
    timestamp: Date;
  }[] = [];

  messages.forEach((msg) => {
    const senderId = getSenderId(msg);
    const msgTime = new Date(msg.timestamp);
    const lastGroup = groups[groups.length - 1];

    if (
      lastGroup &&
      lastGroup.senderId === senderId &&
      msgTime.getTime() - lastGroup.timestamp.getTime() <= 15 * 60 * 1000
    ) {
      lastGroup.messages.push(msg);
    } else {
      groups.push({
        senderId,
        messages: [msg],
        timestamp: msgTime,
      });
    }
  });

  return groups;
};

/**
 * Helper to safely get the other participant in a direct chat
 */
export const resolveOtherParticipant = (chat: Chat | null, currentUserId?: string) => {
  if (!chat || !chat.participants) return null;

  const myId = normalizeId(currentUserId);
  
  // 1. Find index to pull parallel data (names/avatars)
  const otherIdx = chat.participants.findIndex((p) => {
    return normalizeId(p as unknown) !== myId;
  });

  if (otherIdx === -1) return null;
  const otherParticipant = chat.participants[otherIdx];

  // 3. Extract data from available sources
  let name = 'User';
  let avatar = '';
  let username: string | null = null;

  // If participants are objects (populated)
  if (typeof otherParticipant === 'object' && otherParticipant !== null) {
    const p = otherParticipant as User;
    name = p.nickname || p.username || 'User';
    avatar = p.avatar || '';
    username = p.username || null;
  }

  // Backup/Override from parallel arrays (often more up-to-date from chat object)
  if (chat.participantNames?.[otherIdx]) name = chat.participantNames[otherIdx];
  if (chat.participantAvatars?.[otherIdx]) avatar = chat.participantAvatars[otherIdx];
  if (chat.participantUsernames?.[otherIdx]) username = chat.participantUsernames[otherIdx];

  return {
    id: normalizeId(otherParticipant),
    name,
    avatar,
    username,
    isOnline: chat.isOnline
  };
};

/**
 * Helper to format duration in ms to M:SS
 */
export const formatDuration = (ms: number) => {
  if (!ms) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};
