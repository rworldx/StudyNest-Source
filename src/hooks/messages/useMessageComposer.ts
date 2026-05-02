import { useState, useCallback, useRef, useEffect } from 'react';
import { socketService } from '../../services/socketService';
import { dataService } from '../../services/dataService';
import { Chat, Message, User } from '../../types';
import { ChatStatus } from '../../types/message';
import { SOCKET_EVENTS } from '../../constants/socketEvents';

interface MessageState {
  messages: Message[];
  total: number;
}

interface UseMessageComposerProps {
  selectedChatId?: string;
  user: User | null;
  chatStatus: ChatStatus | null;
  checkRestriction: (action: string) => boolean;
  t: (key: string) => string;
  mutateMessages: (updater: (old: MessageState | undefined) => MessageState | undefined) => void;
  mutateChats: (updater: (old: Chat[] | undefined) => Chat[] | undefined) => void;
  scrollMessagesToBottom: (behavior?: ScrollBehavior) => void;
  trackAction: (action: string) => void;
}

export const useMessageComposer = ({
  selectedChatId,
  user,
  chatStatus,
  checkRestriction,
  t,
  mutateMessages,
  mutateChats,
  scrollMessagesToBottom,
  trackAction
}: UseMessageComposerProps) => {
  const [messageInput, setMessageInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const typingTimeoutRef = useRef<{ [conversationId: string]: NodeJS.Timeout }>({});

  // Cleanup typing timeouts on chat switch or unmount
  useEffect(() => {
    return () => {
      Object.values(typingTimeoutRef.current).forEach(clearTimeout);
      typingTimeoutRef.current = {};
    };
  }, [selectedChatId]);

  const handleInputChange = useCallback((val: string) => {
    setMessageInput(val);
    if (!selectedChatId) return;

    socketService.emit(SOCKET_EVENTS.TYPING_START, { conversationId: selectedChatId });

    if (typingTimeoutRef.current[selectedChatId]) {
      clearTimeout(typingTimeoutRef.current[selectedChatId]);
    }
    typingTimeoutRef.current[selectedChatId] = setTimeout(() => {
      socketService.emit(SOCKET_EVENTS.TYPING_STOP, { conversationId: selectedChatId });
    }, 1000);
  }, [selectedChatId]);

  const handleSendMessage = useCallback(async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!checkRestriction('sendMessage')) return;
    if (chatStatus && !chatStatus.canSend) {
      alert(t('errors.dmBlockedTitle'));
      return;
    }
    if (!messageInput.trim() || !selectedChatId || !user?.id) return;

    // Clear typing status
    if (typingTimeoutRef.current[selectedChatId]) {
      clearTimeout(typingTimeoutRef.current[selectedChatId]);
    }
    socketService.emit(SOCKET_EVENTS.TYPING_STOP, { conversationId: selectedChatId });

    const content = messageInput.trim();
    const tempId = `temp_${Date.now()}`;
    setMessageInput('');

    const tempMessage: Message = {
      id: tempId,
      content,
      sender: { id: user.id, username: user.username || '', nickname: user.nickname || '', avatar: user.avatar || '' },
      timestamp: new Date().toISOString(),
      type: 'text',
      status: 'sending',
    };

    mutateMessages((prev) => {
      if (!prev) return { messages: [tempMessage], total: 1 };
      return { ...prev, messages: [...prev.messages, tempMessage], total: (prev.total || 0) + 1 };
    });
    scrollMessagesToBottom();

    mutateChats((prev) => {
      if (!prev || !Array.isArray(prev)) return prev;
      return prev.map((c) =>
        c.id === selectedChatId
          ? {
            ...c,
            lastMessage: {
              ...tempMessage,
              timestamp: typeof tempMessage.timestamp === 'string' ? tempMessage.timestamp : new Date().toISOString(),
            }
          }
          : c
      );
    });

    try {
      const sentMessage = await dataService.sendMessage(selectedChatId, content);
      trackAction('send_message');

      if (sentMessage) {
        mutateMessages((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            messages: prev.messages.map((m) => m.id === tempId ? { ...sentMessage, status: 'sent' as const } : m),
          };
        });
      }
    } catch (error: unknown) {
      console.error('[SendMessage] error:', error);
      alert((error as Error)?.message || 'Failed to send message.');

      mutateMessages((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: prev.messages.map((m) => m.id === tempId ? { ...m, status: 'failed' as const } : m),
        };
      });
    }
  }, [messageInput, selectedChatId, user, chatStatus, checkRestriction, t, mutateMessages, mutateChats, scrollMessagesToBottom, trackAction]);

  return {
    messageInput,
    handleInputChange,
    handleSendMessage,
    isRecording,
    setIsRecording
  };
};
