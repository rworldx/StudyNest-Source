import { io, Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '../constants/socketEvents';

/**
 * Production-grade Socket.IO service
 * handles connection management and raw event emission.
 * decoupled from React logic.
 */
class SocketService {
  private socket: Socket | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  /** Callback set by useSocket hook to sync own isOnline into user state */
  private _onSelfPresenceUpdate: ((isOnline: boolean) => void) | null = null;
  private _pendingPresence: boolean | null = null;

  /** Reactive connection state callback for useSocketConnected hook */
  private _onConnectionChange: ((connected: boolean) => void) | null = null;

  /** Queued listeners registered before socket was created */
  private _pendingListeners: Array<{ event: string; handler: (...args: unknown[]) => void }> = [];

  private _activeConversationId: string | null = null;

  set activeConversationId(id: string | null) {
    this._activeConversationId = id;
    if (id) {
      this.markConversationAsRead(id);
    }
  }

  get activeConversationId(): string | null {
    return this._activeConversationId;
  }

  get connected(): boolean {
    return this.isConnected;
  }

  set onConnectionChange(cb: ((connected: boolean) => void) | null) {
    this._onConnectionChange = cb;
  }

  public set onSelfPresenceUpdate(cb: ((isOnline: boolean) => void) | null) {
    this._onSelfPresenceUpdate = cb;
    if (cb && this._pendingPresence !== null) {
      cb(this._pendingPresence);
      this._pendingPresence = null;
    }
  }

  /**
   * Initialize socket connection
   */
  connect(userId: string, token: string): void {
    if (this.socket) return;

    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
    let socketServerUrl: string;
    
    try {
      if (apiBaseUrl && (apiBaseUrl.startsWith('http://') || apiBaseUrl.startsWith('https://'))) {
        socketServerUrl = new URL(apiBaseUrl).origin;
      } else {
        socketServerUrl = window.location.origin;
      }
    } catch (err) {
      console.warn('[SocketService] Failed to parse apiBaseUrl, falling back to origin:', err);
      socketServerUrl = window.location.origin;
    }

    this.socket = io(socketServerUrl, {
      auth: { token, userId },
      transports: ['websocket', 'polling'],
      timeout: 10000,
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.setupEventListeners();

    for (const { event, handler } of this._pendingListeners) {
      this.socket.on(event, handler);
    }
    this._pendingListeners = [];
  }

  /**
   * Disconnect socket
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
    }
    this.socket = null;
    this.isConnected = false;
    this._pendingPresence = null;
    this._pendingListeners = [];
    this._onSelfPresenceUpdate = null;
    this._onConnectionChange?.(false);
  }

  /**
   * Setup event listeners for real-time updates
   */
  private setupEventListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket!.id);
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this._onConnectionChange?.(true);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      this.isConnected = false;
      this._onConnectionChange?.(false);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error?.message || error || 'Unknown Error');
      this.reconnectAttempts++;
    });

    this.socket.on(SOCKET_EVENTS.SELF_PRESENCE_UPDATE, (payload: { isOnline: boolean }) => {
      if (this._onSelfPresenceUpdate) {
        this._onSelfPresenceUpdate(payload.isOnline);
      } else {
        this._pendingPresence = payload.isOnline;
      }
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error?.message || error || 'Unknown Error');
    });
  }

  /**
   * Emit a socket event
   */
  emit(event: string, data?: unknown): void {
    if (this.socket && this.isConnected) {
      this.socket.emit(event, data);
    }
  }

  /**
   * Subscribe to a socket event.
   * If the socket hasn't been created yet (child effects fire before parent),
   * the listener is queued and replayed once connect() creates the socket.
   */
  on<T = unknown>(event: string, handler: (payload: T) => void): void {
    if (this.socket) {
      this.socket.on(event, handler);
    } else {
      this._pendingListeners.push({ event, handler: handler as (...args: unknown[]) => void });
    }
  }

  /**
   * Unsubscribe from a socket event
   */
  off<T = unknown>(event: string, handler?: (payload: T) => void): void {
    if (this.socket) {
      if (handler) {
        this.socket.off(event, handler);
      } else {
        this.socket.off(event);
      }
    }
    if (handler) {
      this._pendingListeners = this._pendingListeners.filter(
        l => !(l.event === event && l.handler === handler)
      );
    } else {
      this._pendingListeners = this._pendingListeners.filter(l => l.event !== event);
    }
  }

  // Convenience methods
  sendMessage(conversationId: string, content: string, type: 'text' | 'file' = 'text'): void {
    this.emit(SOCKET_EVENTS.SEND_MESSAGE, { conversationId, content, type, timestamp: new Date().toISOString() });
  }

  joinConversation(conversationId: string): void {
    if (!this.socket?.connected) {
      console.warn('[SocketService] joinConversation aborted: socket not connected');
      return;
    }
    // Only join if we are not already active in this room
    if (this._activeConversationId === conversationId) return;
    
    this.emit(SOCKET_EVENTS.JOIN_CONVERSATION, { conversationId });
  }

  leaveConversation(conversationId: string): void {
    if (!this.socket?.connected) return;
    this.emit(SOCKET_EVENTS.LEAVE_CONVERSATION, { conversationId });
  }

  markMessageAsRead(conversationId: string, messageId: string): void {
    if (!this.socket?.connected) return;
    this.emit(SOCKET_EVENTS.MARK_MESSAGE_READ, { conversationId, messageId });
  }

  markConversationAsRead(conversationId: string): void {
    if (!this.socket?.connected) return;
    this.emit(SOCKET_EVENTS.MARK_CONVERSATION_READ, { conversationId });
  }

  startTyping(conversationId: string): void {
    this.emit(SOCKET_EVENTS.TYPING_START, { conversationId });
  }

  stopTyping(conversationId: string): void {
    this.emit(SOCKET_EVENTS.TYPING_STOP, { conversationId });
  }

  joinSession(sessionId: string): void {
    this.emit(SOCKET_EVENTS.JOIN_SESSION, { sessionId });
  }

  leaveSession(sessionId: string): void {
    this.emit(SOCKET_EVENTS.LEAVE_SESSION, { sessionId });
  }

  reconnect(): void {
    if (this.socket && !this.isConnected) {
      this.socket.connect();
    }
  }

  /**
   * Get current connection status details
   */
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      socketId: this.socket?.id || null,
      attempts: this.reconnectAttempts,
    };
  }
}

export const socketService = new SocketService();
if (import.meta.env.VITE_DEBUG_SOCKET === 'true') {
  console.log('[SOCKET_BOOT] has getConnectionStatus:', typeof socketService.getConnectionStatus);
}
export default socketService;
