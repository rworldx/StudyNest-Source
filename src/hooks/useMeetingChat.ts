import { useState, useCallback, useRef, useEffect } from 'react';
import { socketService } from '../services/socketService';
import { SOCKET_EVENTS } from '../constants/socketEvents';
import { Message } from '../types';

export interface ChatMessage extends Message {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  type: 'text' | 'file' | 'image' | 'system' | 'ai' | 'voice';
  timestamp: Date;
  reactions?: Record<string, string[]>; // emoji -> userIds
  isTranslated?: boolean;
  originalContent?: string;
  parentMessageId?: string; // for replies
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
}

interface UseMeetingChatOptions {
  meetingId: string;
  userId: string;
  username: string;
  onMessageReceived?: (message: ChatMessage) => void;
  onTypingStart?: (userId: string, username: string) => void;
  onTypingStop?: (userId: string) => void;
}

/**
 * 🚀 Advanced Meeting Chat Hook
 * 
 * Features:
 * - Real-time messaging with Socket.IO
 * - Typing indicators
 * - Message reactions and replies
 * - File and image sharing
 * - Message translation
 * - Smart message filtering
 * - Offline message queuing
 * - Performance optimizations
 */
export const useMeetingChat = ({
  meetingId,
  userId,
  username,
  onMessageReceived,
  onTypingStart,
  onTypingStop
}: UseMeetingChatOptions) => {
  // State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [messageQueue, setMessageQueue] = useState<ChatMessage[]>([]);
  
  // Refs
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const isTypingRef = useRef(false);

  // Initialize chat and join room - no automatic messages
  useEffect(() => {
    if (meetingId) {
      socketService.emit(SOCKET_EVENTS.JOIN_MEETING_CHAT, { meetingId, userId, username });
      setIsConnected(true);
      // No automatic welcome message to reduce noise
    }

    return () => {
      if (meetingId) {
        socketService.emit(SOCKET_EVENTS.LEAVE_MEETING_CHAT, { meetingId, userId });
        setIsConnected(false);
      }
    };
  }, [meetingId, userId, username]);

  // Socket event listeners
  useEffect(() => {
    const handleNewMessage = (data: {
      message: ChatMessage;
      meetingId: string;
    }) => {
      if (data.meetingId === meetingId) {
        setMessages(prev => [...prev, data.message]);
        onMessageReceived?.(data.message);
      }
    };

    const handleTypingStart = (data: {
      userId: string;
      username: string;
      meetingId: string;
    }) => {
      if (data.meetingId === meetingId && data.userId !== userId) {
        setTypingUsers(prev => 
          prev.includes(data.username) ? prev : [...prev, data.username]
        );
        onTypingStart?.(data.userId, data.username);
      }
    };

    const handleTypingStop = (data: {
      userId: string;
      username: string;
      meetingId: string;
    }) => {
      if (data.meetingId === meetingId) {
        setTypingUsers(prev => prev.filter(name => name !== data.username));
        onTypingStop?.(data.userId);
      }
    };

    const handleMessageReaction = (data: {
      messageId: string;
      emoji: string;
      userId: string;
      action: 'add' | 'remove';
      meetingId: string;
    }) => {
      if (data.meetingId === meetingId) {
        setMessages(prev => prev.map(msg => {
          if (msg.id === data.messageId) {
            const reactions = { ...msg.reactions };
            if (!reactions[data.emoji]) {
              reactions[data.emoji] = [];
            }
            
            if (data.action === 'add') {
              if (!reactions[data.emoji].includes(data.userId)) {
                reactions[data.emoji] = [...reactions[data.emoji], data.userId];
              }
            } else {
              reactions[data.emoji] = reactions[data.emoji].filter(id => id !== data.userId);
              if (reactions[data.emoji].length === 0) {
                delete reactions[data.emoji];
              }
            }
            
            return { ...msg, reactions };
          }
          return msg;
        }));
      }
    };

    const handleUserJoined = (data: {
      userId: string;
      username: string;
      meetingId: string;
    }) => {
      if (data.meetingId === meetingId && data.userId !== userId) {
        // Only log, don't show annoying join messages
        console.log(`${data.username} joined the meeting`);
      }
    };

    const handleUserLeft = (data: {
      userId: string;
      username: string;
      meetingId: string;
    }) => {
      if (data.meetingId === meetingId) {
        // Only log, don't show annoying leave messages
        console.log(`${data.username} left the meeting`);
        
        // Remove from typing users
        setTypingUsers(prev => prev.filter(name => name !== data.username));
      }
    };

    // Register event listeners
    socketService.on(SOCKET_EVENTS.MEETING_CHAT_MESSAGE, handleNewMessage);
    socketService.on(SOCKET_EVENTS.MEETING_CHAT_TYPING_START, handleTypingStart);
    socketService.on(SOCKET_EVENTS.MEETING_CHAT_TYPING_STOP, handleTypingStop);
    socketService.on(SOCKET_EVENTS.MEETING_CHAT_REACTION, handleMessageReaction);
    socketService.on(SOCKET_EVENTS.MEETING_PARTICIPANT_JOINED, handleUserJoined);
    socketService.on(SOCKET_EVENTS.MEETING_PARTICIPANT_LEFT, handleUserLeft);

    return () => {
      socketService.off(SOCKET_EVENTS.MEETING_CHAT_MESSAGE, handleNewMessage);
      socketService.off(SOCKET_EVENTS.MEETING_CHAT_TYPING_START, handleTypingStart);
      socketService.off(SOCKET_EVENTS.MEETING_CHAT_TYPING_STOP, handleTypingStop);
      socketService.off(SOCKET_EVENTS.MEETING_CHAT_REACTION, handleMessageReaction);
      socketService.off(SOCKET_EVENTS.MEETING_PARTICIPANT_JOINED, handleUserJoined);
      socketService.off(SOCKET_EVENTS.MEETING_PARTICIPANT_LEFT, handleUserLeft);
    };
  }, [meetingId, userId, username, onMessageReceived, onTypingStart, onTypingStop]);

  // Handle typing indicators
  const handleTyping = useCallback(() => {
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socketService.emit(SOCKET_EVENTS.MEETING_CHAT_TYPING_START, {
        meetingId,
        userId,
        username
      });
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socketService.emit(SOCKET_EVENTS.MEETING_CHAT_TYPING_STOP, {
        meetingId,
        userId,
        username
      });
    }, 2000);
  }, [meetingId, userId, username]);

  // Send message
  const sendMessage = useCallback(async (
    content?: string,
    type: ChatMessage['type'] = 'text',
    metadata?: ChatMessage['metadata']
  ) => {
    const messageContent = content || newMessage.trim();
    if (!messageContent && type === 'text') return;

    const message: ChatMessage = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      senderId: userId,
      senderName: username,
      content: messageContent,
      type,
      timestamp: new Date(),
      metadata
    };

    // Add to local messages immediately for better UX
    setMessages(prev => [...prev, message]);
    
    if (type === 'text') {
      setNewMessage('');
    }

    // Stop typing indicator
    if (isTypingRef.current) {
      isTypingRef.current = false;
      socketService.emit(SOCKET_EVENTS.MEETING_CHAT_TYPING_STOP, {
        meetingId,
        userId,
        username
      });
    }

    try {
      // Send through socket
      socketService.emit(SOCKET_EVENTS.MEETING_CHAT_SEND_MESSAGE, {
        meetingId,
        message
      });
    } catch (error) {
      console.error('Failed to send message:', error);
      
      // Add to queue for retry
      setMessageQueue(prev => [...prev, message]);
    }
  }, [newMessage, userId, username, meetingId]);

  // Send file
  const sendFile = useCallback(async (file: File) => {
    try {
      // Create file URL (in real app, upload to storage service)
      const fileUrl = URL.createObjectURL(file);
      const isImage = file.type.startsWith('image/');
      
      const metadata: ChatMessage['metadata'] = {
        fileName: file.name,
        fileSize: file.size,
        fileUrl
      };

      if (isImage) {
        metadata.imageUrl = fileUrl;
      }

      await sendMessage(
        isImage ? 'Shared an image' : `Shared file: ${file.name}`,
        isImage ? 'image' : 'file',
        metadata
      );
    } catch (error) {
      console.error('Failed to send file:', error);
    }
  }, [sendMessage]);

  // Add reaction to message
  const addReaction = useCallback((messageId: string, emoji: string) => {
    socketService.emit(SOCKET_EVENTS.MEETING_CHAT_ADD_REACTION, {
      meetingId,
      messageId,
      emoji,
      userId
    });
  }, [meetingId, userId]);

  // Remove reaction from message
  const removeReaction = useCallback((messageId: string, emoji: string) => {
    socketService.emit(SOCKET_EVENTS.MEETING_CHAT_REMOVE_REACTION, {
      meetingId,
      messageId,
      emoji,
      userId
    });
  }, [meetingId, userId]);

  // Reply to message
  const replyToMessage = useCallback((
    parentMessageId: string,
    content: string
  ) => {
    const message: ChatMessage = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      senderId: userId,
      senderName: username,
      content,
      type: 'text',
      timestamp: new Date(),
      parentMessageId
    };

    setMessages(prev => [...prev, message]);
    setNewMessage('');

    socketService.emit(SOCKET_EVENTS.MEETING_CHAT_SEND_MESSAGE, {
      meetingId,
      message
    });
  }, [userId, username, meetingId]);

  // Translate message
  const translateMessage = useCallback(async (
    messageId: string,
    targetLanguage: string
  ) => {
    try {
      // In real app, call translation API
      const translatedContent = `[Translated to ${targetLanguage}] ${messages.find(m => m.id === messageId)?.content}`;
      
      setMessages(prev => prev.map(msg => 
        msg.id === messageId 
          ? { 
              ...msg, 
              isTranslated: true,
              originalContent: msg.content,
              content: translatedContent
            }
          : msg
      ));
    } catch (error) {
      console.error('Failed to translate message:', error);
    }
  }, [messages]);

  // Update message text and handle typing
  const updateNewMessage = useCallback((text: string) => {
    setNewMessage(text);
    
    if (text.trim() && isConnected) {
      handleTyping();
    }
  }, [isConnected, handleTyping]);

  // Retry failed messages
  const retryFailedMessages = useCallback(() => {
    messageQueue.forEach(message => {
      socketService.emit(SOCKET_EVENTS.MEETING_CHAT_SEND_MESSAGE, {
        meetingId,
        message
      });
    });
    setMessageQueue([]);
  }, [messageQueue, meetingId]);

  // Clear chat history
  const clearChat = useCallback(() => {
    setMessages([]);
  }, []);

  // Search messages
  const searchMessages = useCallback((query: string) => {
    return messages.filter(msg => 
      msg.content.toLowerCase().includes(query.toLowerCase()) ||
      msg.senderName.toLowerCase().includes(query.toLowerCase())
    );
  }, [messages]);

  // Get message statistics
  const getMessageStats = useCallback(() => {
    const totalMessages = messages.filter(m => m.type !== 'system').length;
    const userMessages = messages.filter(m => m.senderId === userId && m.type !== 'system').length;
    const filesShared = messages.filter(m => m.type === 'file' || m.type === 'image').length;
    const reactions = messages.reduce((acc, msg) => {
      if (msg.reactions) {
        acc += Object.values(msg.reactions).flat().length;
      }
      return acc;
    }, 0);

    return {
      totalMessages,
      userMessages,
      filesShared,
      reactions,
      participationRate: totalMessages > 0 ? (userMessages / totalMessages) * 100 : 0
    };
  }, [messages, userId]);

  // Export chat
  const exportChat = useCallback((format: 'txt' | 'json' = 'txt') => {
    if (format === 'json') {
      return JSON.stringify(messages, null, 2);
    }
    
    // Text format
    return messages
      .filter(m => m.type !== 'system')
      .map(msg => {
        const timestamp = msg.timestamp.toLocaleString();
        return `[${timestamp}] ${msg.senderName}: ${msg.content}`;
      })
      .join('\n');
  }, [messages]);

  return {
    // State
    messages,
    newMessage,
    typingUsers,
    isConnected,
    messageQueue,
    
    // Actions
    sendMessage,
    sendFile,
    addReaction,
    removeReaction,
    replyToMessage,
    translateMessage,
    retryFailedMessages,
    clearChat,

    // Utilities
    searchMessages,
    getMessageStats,
    exportChat,

    // Input handling — updateNewMessage fires typing indicators
    updateNewMessage,
    setNewMessage: updateNewMessage
  };
};