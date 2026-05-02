import { useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext.context';
import { socketService } from '../services/socketService';

/**
 * Hook for managing Socket.IO connection with authentication
 */
export function useSocket() {
  const { user, token, updateUser } = useAuth();
  const isConnectedRef = useRef(false);

  // Wire up presence sync: when server sends self_presence_update, update local user state
  useEffect(() => {
    socketService.onSelfPresenceUpdate = (isOnline: boolean) => {
      updateUser({ isOnline } as Partial<import('../types').User>);
    };
    return () => {
      socketService.onSelfPresenceUpdate = null;
    };
  }, [updateUser]);

  useEffect(() => {
    // 1. If we have credentials and aren't connected, connect.
    if (user && token && !isConnectedRef.current) {
      socketService.connect(user.id, token);
      isConnectedRef.current = true;
    }

    // 2. If user logs out (user object is null)
    if (!user && isConnectedRef.current) {
      console.log('Disconnecting from socket (logout)...');
      socketService.disconnect();
      isConnectedRef.current = false;
    }

    // 3. Cleanup function runs on unmount.
    // In React 18 StrictMode, this runs immediately after first mount.
    // We do NOT disconnect here, otherwise we sever the global socket for other components.
    // However, if the entire app unmounts (e.g. navigation away), we don't necessarily 
    // want to drop the socket either unless they log out.
    return () => {
      // Intentionally left blank to protect connection from StrictMode unmounts.
      // The socket logic correctly remains alive until explicit logout.
    };
  }, [user, token, updateUser]);

  const status = (socketService as { 
    getConnectionStatus?: () => { connected: boolean; socketId: string | null; attempts: number } 
  }).getConnectionStatus?.() ?? {
    connected: isConnectedRef.current,
    socketId: null,
    attempts: 0,
  };

  return {
    isConnected: isConnectedRef.current,
    connectionStatus: status,
    reconnect: (socketService as { reconnect?: () => void }).reconnect?.bind(socketService) ?? (() => {}),
  };
}

/**
 * Hook for real-time messaging features
 */
export function useRealtimeMessaging(conversationId?: string) {
  const { isConnected } = useSocket();

  useEffect(() => {
    if (conversationId && isConnected) {
      // Join conversation room for real-time updates
      socketService.joinConversation(conversationId);

      return () => {
        // Leave conversation when component unmounts
        socketService.leaveConversation(conversationId);
      };
    }
  }, [conversationId, isConnected]);

  return {
    sendMessage: (content: string, type: 'text' | 'file' = 'text') => {
      if (conversationId) {
        socketService.sendMessage(conversationId, content, type);
      }
    },
    markAsRead: (messageId: string) => {
      if (conversationId) {
        socketService.markMessageAsRead(conversationId, messageId);
      }
    },
    startTyping: () => {
      if (conversationId) {
        socketService.startTyping(conversationId);
      }
    },
    stopTyping: () => {
      if (conversationId) {
        socketService.stopTyping(conversationId);
      }
    },
  };
}

/**
 * Hook for real-time session features
 */
export function useRealtimeSession(sessionId?: string) {
  const { isConnected } = useSocket();

  useEffect(() => {
    if (sessionId && isConnected) {
      // Join session room for real-time updates
      socketService.joinSession(sessionId);

      return () => {
        // Leave session when component unmounts
        socketService.leaveSession(sessionId);
      };
    }
  }, [sessionId, isConnected]);

  return {
    joinSession: () => {
      if (sessionId) {
        socketService.joinSession(sessionId);
      }
    },
    leaveSession: () => {
      if (sessionId) {
        socketService.leaveSession(sessionId);
      }
    },
  };
}

/**
 * Hook for connection status monitoring
 */
export function useConnectionStatus() {
  const { isConnected, connectionStatus } = useSocket();

  return {
    isConnected,
    socketId: connectionStatus?.socketId || null,
    reconnect: socketService.reconnect.bind(socketService),
  };
}
