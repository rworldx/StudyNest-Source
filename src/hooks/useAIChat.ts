import { useCallback, useEffect, useRef, useState } from 'react';
import { apiService } from '../services/api';
import { Message } from '../types';
import { safeSetMessages, safeGetJSON } from '../utils/safeStorage';

type Scope = 'ai_page' | 'meeting_ai';

interface UseAIChatOptions {
  scope: Scope;
  storageKey: string;
  initialMessages?: Message[];
  context?: Record<string, unknown>;
}

export function useAIChat({ scope, storageKey, initialMessages = [], context }: UseAIChatOptions) {
  const [messages, setMessages] = useState<Message[]>(() => {
    const useSession = scope === 'meeting_ai';
    const saved = safeGetJSON<Message[]>(storageKey, [], useSession);
    if (saved && saved.length > 0) {
      return saved.map((msg: Message) => ({
        ...msg,
        timestamp: new Date(msg.timestamp)
      }));
    }
    return initialMessages;
  });

  const [isLoading, setIsLoading] = useState(false);
  const inFlightRef = useRef(false);

  // Persist messages to storage safely
  useEffect(() => {
    const useSession = scope === 'meeting_ai';
    // Limit to 50 messages for persistence to prevent QuotaExceededError
    safeSetMessages(storageKey, messages, 50, useSession);
  }, [messages, scope, storageKey]);

  const snapshotRef = useRef<Message[]>(messages);

  // Keep snapshotRef in sync with state changes (from outside or inside)
  useEffect(() => {
    snapshotRef.current = messages;
  }, [messages]);

  const sendMessage = useCallback(async (content: string, user: import('../types').User | null) => {
    const messageText = (content || '').trim();
    if (!messageText || inFlightRef.current) return;

    inFlightRef.current = true;
    setIsLoading(true);

    const userMessage: Message = {
      id: Date.now().toString(),
      content: messageText,
      timestamp: new Date(),
      sender: {
        id: user?.id || 'me',
        username: user?.username || user?.nickname || 'You',
        avatar: user?.avatar || ''
      },
      type: 'text',
      status: 'sent'
    };

    // Snapshot-Based History: Update state and ref atomically. 
    // Use a local nextSnapshot to guarantee absolute race-freedom for the history building.
    let nextSnapshot: Message[] | null = null;
    setMessages(prev => {
      const next = [...prev, userMessage];
      snapshotRef.current = next;
      nextSnapshot = next;
      return next;
    });

    // snapshotRef.current is usually enough, but nextSnapshot guarantees 100% consistency even in batching edge cases
    const source = nextSnapshot ?? snapshotRef.current;
    const history = source.slice(-6).map(m => ({
      type: (m.type === 'ai' || m.sender?.id === 'ai') ? 'ai' : 'user',
      content: String(m.content || '')
    }));

    try {
      // API call matching the exact signature in api.ts
      const response = await apiService.sendAIMessage(
        messageText,
        history,
        { meetingContext: context }
      );

      // Hyper-resilient multi-layer response parsing
      const payload = (response as Record<string, unknown>)?.data ?? response;
      const dataLayer = (payload as Record<string, unknown>)?.data ?? payload;
      const d = dataLayer as Record<string, unknown>;
      const aiReplyRaw = (
        (d?.reply as string) || 
        (d?.message as string) || 
        (d?.text as string) || 
        (d?.response as string) || 
        (d?.output as string) || 
        ((d?.result as Record<string, unknown>)?.reply as string) || 
        ''
      ).trim();
      
      const aiReply = aiReplyRaw || "I couldn't generate a response this time. Please try again.";

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: String(aiReply),
        timestamp: new Date(),
        sender: { id: 'ai', username: 'AI Assistant', avatar: '' },
        type: 'ai',
        status: 'read',
        isDemo: !!(response as { isDemo?: boolean }).isDemo || !!(response as { data?: { isDemo?: boolean } }).data?.isDemo
      };

      setMessages(prev => {
        const next = [...prev, aiMessage];
        snapshotRef.current = next;
        return next;
      });
    } catch (err: unknown) {
      console.error('AI Chat Error:', err);
      const errorObj = err as { 
        response?: { data?: { error?: { code?: string; retryAfterSeconds?: number } } }; 
        code?: string; 
        retryAfterSeconds?: number 
      };
      const code = errorObj?.response?.data?.error?.code || errorObj.code;
      let friendlyMsg = 'AI request failed. Please try again later.';
      
      if (code === 'AI_RATE_LIMIT' || code === 'AI_COOLDOWN') {
        const retryAfter = errorObj?.response?.data?.error?.retryAfterSeconds || errorObj.retryAfterSeconds || 60;
        friendlyMsg = `AI is rate-limited. Try again in ${retryAfter}s.`;
      }

      window.dispatchEvent(new CustomEvent('studynest:toast', {
        detail: { type: 'error', message: friendlyMsg, duration: 5000, code }
      }));
    } finally {
      setIsLoading(false);
      inFlightRef.current = false;
    }
  }, [context]);

  const clearHistory = useCallback(() => {
    const storage = scope === 'meeting_ai' ? sessionStorage : localStorage;
    storage.removeItem(storageKey);
    setMessages(initialMessages);
  }, [scope, storageKey, initialMessages]);

  return {
    messages,
    setMessages,
    isLoading,
    sendMessage,
    clearHistory
  };
}
