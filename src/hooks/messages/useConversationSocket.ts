import { useEffect, useRef } from 'react';
import { socketService } from '../../services/socketService';
import { ChatStatus } from '../../types/message';
import { Chat } from '../../types';
import { apiService } from '../../services/api';
import { SOCKET_EVENTS } from '../../constants/socketEvents';

interface UseConversationSocketProps {
  selectedChat: Chat | null;
  isSocketConnected: boolean;
  userId?: string;
  isAtBottom: boolean;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
  setTypingUsers: React.Dispatch<React.SetStateAction<{ [conversationId: string]: boolean }>>;
  setChatStatus: (status: ChatStatus | null) => void;
}

export const useConversationSocket = ({
  selectedChat,
  isSocketConnected,
  userId,
  isAtBottom,
  scrollToBottom,
  setTypingUsers,
  setChatStatus
}: UseConversationSocketProps) => {
  const selectedChatId = selectedChat?.id;
  const statusReqIdRef = useRef(0);
  
  // 1. Connection/Room Management
  useEffect(() => {
    if (!selectedChatId || !isSocketConnected) {
      socketService.activeConversationId = null;
      return;
    }

    // Single owner for join/leave
    socketService.joinConversation(selectedChatId);
    socketService.activeConversationId = selectedChatId;
    socketService.markConversationAsRead(selectedChatId);

    return () => {
      socketService.activeConversationId = null;
      socketService.leaveConversation(selectedChatId);
    };
  }, [selectedChatId, isSocketConnected]);

  // 2. Incoming Messages & Typing & Status Events
  useEffect(() => {
    const handleNewMessage = (payload: { conversationId?: string; senderId?: string }) => {
      if (selectedChatId && payload?.conversationId === selectedChatId) {
        if (isAtBottom || payload.senderId === userId) {
          scrollToBottom('smooth');
        }
        socketService.markConversationAsRead(selectedChatId);
      }
    };

    const handleTyping = (data: { chatId: string; isTyping: boolean }) => {
      if (data.chatId) {
        setTypingUsers(prev => {
          const next = { ...prev };
          if (data.isTyping) {
            next[data.chatId] = true;
          } else {
            delete next[data.chatId];
          }
          return next;
        });
      }
    };

    const handleRelationshipUpdate = async () => {
      if (!selectedChatId || selectedChat?.type !== 'individual') return;
      
      const reqId = ++statusReqIdRef.current;
      try {
        const status = await apiService.getConversationStatus(selectedChatId);
        if (reqId === statusReqIdRef.current) {
          setChatStatus(status);
        }
      } catch (e) {
        console.error('Failed to update chat status on event', e);
        if (reqId === statusReqIdRef.current) {
          setChatStatus({ canSend: true, reason: 'ok' });
        }
      }
    };

    socketService.on(SOCKET_EVENTS.NEW_MESSAGE, handleNewMessage);
    socketService.on(SOCKET_EVENTS.MESSAGE_NEW, handleNewMessage);
    socketService.on(SOCKET_EVENTS.USER_TYPING, handleTyping);
    socketService.on(SOCKET_EVENTS.RELATIONSHIP_UPDATED, handleRelationshipUpdate);

    return () => {
      socketService.off(SOCKET_EVENTS.NEW_MESSAGE, handleNewMessage);
      socketService.off(SOCKET_EVENTS.MESSAGE_NEW, handleNewMessage);
      socketService.off(SOCKET_EVENTS.USER_TYPING, handleTyping);
      socketService.off(SOCKET_EVENTS.RELATIONSHIP_UPDATED, handleRelationshipUpdate);
    };
  }, [selectedChatId, selectedChat?.type, userId, isAtBottom, scrollToBottom, setTypingUsers, setChatStatus]);

  // 3. Initial/Selection Status Polling
  useEffect(() => {
    const loadStatus = async () => {
      if (!selectedChatId) {
        setChatStatus({ canSend: true, reason: 'ok' });
        return;
      }
      
      // Optimization: Only load DM status for individuals
      if (selectedChat?.type === 'group') {
        setChatStatus({ canSend: true, reason: 'ok' });
        return;
      }

      const reqId = ++statusReqIdRef.current;
      try {
        const status = await apiService.getConversationStatus(selectedChatId);
        if (reqId === statusReqIdRef.current) {
          setChatStatus(status);
        }
      } catch (e) {
        console.error('Failed to load chat status', e);
        if (reqId === statusReqIdRef.current) {
          setChatStatus({ canSend: true, reason: 'ok' });
        }
      }
    };
    loadStatus();
  }, [selectedChatId, selectedChat?.type, setChatStatus]);
};
