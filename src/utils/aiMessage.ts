import { Message } from '../types';

export interface NormalizedAIMessage {
  id: string;
  content: string;
  timestamp: string | number | Date;
  role: string;
  type?: string; 
  imageUrl?: string;
  isDemo?: boolean;
  [key: string]: unknown;
}


/**
 * Canonical helper to normalize AI message payloads from diverse shapes.
 * Handles: reply, content, text, message, data.reply, data.content, and data.message.
 * Standardizes timestamp, ID, and role/type detection.
 */
export const normalizeAIMessage = (m: Message | Record<string, unknown>): NormalizedAIMessage => {
  const obj = m as Record<string, unknown>;
  if (!obj) return obj as unknown as NormalizedAIMessage;

  const getStr = (o: Record<string, unknown> | null | undefined, key: string): string => {
    return (typeof o?.[key] === 'string' && (o[key] as string).trim()) ? (o[key] as string) : '';
  };

  const mData = obj.data as Record<string, unknown> | undefined;
  const contentRaw =
    getStr(obj, 'content') ||
    getStr(obj, 'reply') ||
    getStr(obj, 'text') ||
    getStr(obj, 'message') ||
    getStr(obj, 'response') ||
    getStr(mData, 'reply') ||
    getStr(mData, 'content') ||
    getStr(mData, 'message') ||
    getStr(mData, 'text') ||
    getStr(mData, 'response') ||
    '';

  // Robust Timestamp validation
  const tsRaw = obj.timestamp || obj.createdAt || mData?.timestamp || Date.now();
  const timestamp = Number.isFinite(new Date(tsRaw as string | number | Date).getTime()) ? tsRaw : Date.now();

  const role =
    (obj.role as string) || (obj.type === 'ai' ? 'assistant' : 'user');

  // Assistant Content Marker: ensure assistant bubbles are never empty
  let content = contentRaw.trim();
  if (!content && role === 'assistant') {
    console.warn('[AI_EMPTY_PAYLOAD] Assistant message content is empty, falling back to "..."');
    content = '...';
  } else if (!content) {
    content = '';
  }

  // Safe ID generation to prevent React key collisions
  const id =
    (obj.id as string) ||
    (obj._id as string) ||
    (obj.requestId as string) ||
    `${role}-${Number(new Date(timestamp as string | number | Date).getTime())}-${Math.random().toString(36).slice(2, 8)}`;

  return { 
    ...obj, 
    id,
    content, 
    timestamp: timestamp as string | number | Date, 
    role 
  };
};
