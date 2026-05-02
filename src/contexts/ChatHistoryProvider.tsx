import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Message } from '../types';
import { safeGetJSON, safeSetJSON } from '../utils/safeStorage';
import apiService from '../services/api';
import { useAuth } from './AuthContext.context';
import { ChatConversation, ChatHistoryContext, ChatHistoryContextType } from './ChatHistoryContext.context';

const STORAGE_BASE_KEY = 'studynest_chat_history';
const MAX_CONVERSATIONS = 20;
const MAX_MESSAGES_PER_CONVERSATION = 30;

const stripDataURIs = (messages: Message[]): Message[] =>
  messages.map(msg => ({
    ...msg,
    imageUrl: msg.imageUrl?.startsWith('data:') ? undefined : msg.imageUrl,
  }));

const hasUserContent = (messages: Message[]): boolean =>
  messages.some(m => m.type !== 'ai' && m.content?.trim());

export const ChatHistoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const titleGenPendingRef = useRef<Set<string>>(new Set());

  const userKey = user?.id ? `${STORAGE_BASE_KEY}:${user.id}` : null;

  useEffect(() => {
    if (!userKey) {
      setConversations([]);
      setActiveConversationId(null);
      return;
    }

    const parsed = safeGetJSON<Record<string, unknown>[]>(userKey, []);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const conversationsWithDates = parsed
        .filter((conv) => conv && conv.id && conv.messages)
        .map((conv) => {
          try {
            return {
              ...conv,
              createdAt: new Date(conv.createdAt as string),
              updatedAt: new Date(conv.updatedAt as string),
              messages: (Array.isArray(conv.messages) ? conv.messages : []).map((msg: Record<string, unknown>) => ({
                ...msg,
                timestamp: new Date(msg.timestamp as string)
              }))
            } as ChatConversation;
          } catch {
            return null;
          }
        })
        .filter((c): c is ChatConversation => c !== null);

      setConversations(conversationsWithDates);

      if (conversationsWithDates.length > 0) {
        const mostRecent = [...conversationsWithDates].sort((a, b) =>
          b.updatedAt.getTime() - a.updatedAt.getTime()
        )[0];
        setActiveConversationId(mostRecent.id);
      }
    } else {
      setConversations([]);
      setActiveConversationId(null);
    }
  }, [userKey]);

  useEffect(() => {
    if (!userKey || conversations.length === 0) return;

    const toSave = conversations
      .filter(conv => hasUserContent(conv.messages))
      .map(conv => ({
        ...conv,
        messages: stripDataURIs(conv.messages.slice(-MAX_MESSAGES_PER_CONVERSATION)),
      }));

    if (toSave.length > 0) {
      safeSetJSON(userKey, toSave);
    }
  }, [conversations, userKey]);

  const generateTitleFromFirstMessage = useCallback((firstMessage: string): string => {
    const cleaned = firstMessage
      .replace(/[*_`#]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length <= 30) return cleaned;

    const words = cleaned.split(' ');
    let title = '';
    for (const word of words) {
      if ((title + ' ' + word).length <= 30) {
        title = title ? title + ' ' + word : word;
      } else break;
    }
    return title || cleaned.substring(0, 27) + '...';
  }, []);

  const tryGenerateAITitle = useCallback((convId: string, messages: Message[]) => {
    if (titleGenPendingRef.current.has(convId)) return;
    titleGenPendingRef.current.add(convId);

    const formatted = messages
      .filter(m => m.content?.trim())
      .slice(0, 4)
      .map(m => ({
        role: m.type === 'ai' ? 'assistant' as const : 'user' as const,
        content: m.content.substring(0, 200),
      }));

    apiService.generateAITitle(formatted).then(title => {
      if (title) {
        setConversations(prev => prev.map(conv =>
          conv.id === convId ? { ...conv, title, titleGenerated: true, updatedAt: new Date() } : conv
        ));
      }
    }).catch(() => {}).finally(() => {
      titleGenPendingRef.current.delete(convId);
    });
  }, []);

  const createNewConversation = useCallback((): string => {
    const now = new Date();
    const newConversation: ChatConversation = {
      id: `chat_${now.getTime()}_${Math.random().toString(36).substring(2, 9)}`,
      title: 'New Chat',
      messages: [],
      createdAt: now,
      updatedAt: now,
      titleGenerated: false,
    };

    setConversations(prev => {
      const updated = prev.length >= MAX_CONVERSATIONS
        ? [newConversation, ...prev.slice(0, MAX_CONVERSATIONS - 1)]
        : [newConversation, ...prev];
      return updated;
    });

    setActiveConversationId(newConversation.id);
    return newConversation.id;
  }, []);

  const switchToConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const updateConversationMessages = useCallback((id: string, messages: Message[]) => {
    setConversations(prev => {
      return prev.map(conv => {
        if (conv.id === id) {
          let title = conv.title;
          if (title === 'New Chat' && messages.length > 0) {
            const firstUserMessage = messages.find(m => m.type !== 'ai');
            if (firstUserMessage) title = generateTitleFromFirstMessage(firstUserMessage.content);
          }
          const trimmedMessages = messages.slice(-MAX_MESSAGES_PER_CONVERSATION);
          return { ...conv, messages: trimmedMessages, title, updatedAt: new Date() };
        }
        return conv;
      });
    });

    const conv = conversations.find(c => c.id === id);
    const hasFirstAIReply = messages.some(m => m.type === 'ai');
    const hasUserMsg = messages.some(m => m.type !== 'ai' && m.content?.trim());
    if (hasFirstAIReply && hasUserMsg && !conv?.titleGenerated) {
      const realMessages = messages.filter(m => m.content?.trim());
      if (realMessages.length >= 2) tryGenerateAITitle(id, realMessages);
    }
  }, [generateTitleFromFirstMessage, tryGenerateAITitle, conversations]);

  const deleteConversation = useCallback((id: string) => {
    setConversations(prev => {
      const filtered = prev.filter(conv => conv.id !== id);
      if (id === activeConversationId) {
        if (filtered.length > 0) {
          const mostRecent = [...filtered].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
          setActiveConversationId(mostRecent.id);
        } else setActiveConversationId(null);
      }
      return filtered;
    });
  }, [activeConversationId]);

  const updateConversationTitle = useCallback((id: string, title: string) => {
    setConversations(prev => prev.map(conv =>
      conv.id === id ? { ...conv, title, titleGenerated: true, updatedAt: new Date() } : conv
    ));
  }, []);

  const clearAllConversations = useCallback(() => {
    if (userKey) localStorage.removeItem(userKey);
    setConversations([]);
    setActiveConversationId(null);
  }, [userKey]);

  const activeConversation = conversations.find(conv => conv.id === activeConversationId) || null;

  const value: ChatHistoryContextType = {
    conversations,
    activeConversationId,
    activeConversation,
    createNewConversation,
    switchToConversation,
    updateConversationMessages,
    deleteConversation,
    updateConversationTitle,
    generateTitleFromFirstMessage,
    clearAllConversations
  };

  return <ChatHistoryContext.Provider value={value}>{children}</ChatHistoryContext.Provider>;
};
