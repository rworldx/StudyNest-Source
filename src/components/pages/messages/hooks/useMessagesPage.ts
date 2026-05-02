import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { Chat, Message } from '../../../../types';
import { ChatStatus } from '../../../../types/message';
import { apiService } from '../../../../services/api';
import { usePartnerSync } from '../../../../hooks/usePartnerSync';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import { useKeyboardInset } from '../../../../hooks/useKeyboardInset';
import { useSocketConnected } from '../../../../hooks/useSocketConnected';
import { useChats, useMessages, messageKeys } from '../../../../hooks/useMessages';
import usePagePerformance from '../../../../hooks/usePagePerformance';
import { useQueryClient } from '@tanstack/react-query';
import { redistributeMessagesToPages, CacheData } from '../../../../utils/messagesCache';
import { useConversationSocket } from '../../../../hooks/messages/useConversationSocket';
import { useArchivedChats } from '../../../../hooks/messages/useArchivedChats';
import { useMessageComposer } from '../../../../hooks/messages/useMessageComposer';
import { useModerationActions } from '../../../../hooks/messages/useModerationActions';
import { resolveOtherParticipant } from '../utils/messageUtils';
import { useScrollPersistence, useElementScrollPersistence, usePageStatePersistence } from '../../../../contexts/NavigationContext';
import { useOptimizedSearch } from '../../../../utils/componentUtils';
import { dataService } from '../../../../services/dataService';
import { useVoiceRecording } from './useVoiceRecording';

function extractRoomId(resp: unknown): string | undefined {
  if (!resp || typeof resp !== 'object') return undefined;
  const r = resp as {
    roomId?: string;
    data?: { roomId?: string; meeting?: { roomId?: string }; data?: { roomId?: string; meeting?: { roomId?: string } } };
    meeting?: { roomId?: string };
  };
  const candidates = [r.roomId, r.data?.roomId, r.meeting?.roomId, r.data?.meeting?.roomId, r.data?.data?.roomId, r.data?.data?.meeting?.roomId];
  return candidates.find(x => typeof x === 'string' && x.length > 0) as string | undefined;
}

export function useMessagesPage() {
  useKeyboardInset();
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { requireVerified, isLimited, checkRestriction } = useRestrictedAction();
  const { trackAction } = usePagePerformance('messages');
  const isSocketConnected = useSocketConnected();
  const queryClient = useQueryClient();
  const { refreshPartnerState } = usePartnerSync();

  // Core state
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [messageSearchTerm, setMessageSearchTerm] = useState('');
  const [timeTick, setTimeTick] = useState(0);

  // Confirmation modals
  const [showConfirmRemovePartner, setShowConfirmRemovePartner] = useState<string | null>(null);
  const [showConfirmClearChat, setShowConfirmClearChat] = useState<string | null>(null);
  const [showConfirmBlock, setShowConfirmBlock] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState<string | null>(null);

  // UI overlays
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [showMediaZone, setShowMediaZone] = useState(false);
  const [showChatMenu, setShowChatMenu] = useState<string | null>(null);
  const [showInviteToSession, setShowInviteToSession] = useState<string | null>(null);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [showBlockedContacts, setShowBlockedContacts] = useState(false);

  // Sort/filter
  const [sortBy, setSortBy] = useState<'recent' | 'unread' | 'pinned'>('recent');
  const [filterCategory, setFilterCategory] = useState<'all' | 'general' | 'study' | 'personal' | 'work'>('all');
  const [focusModeEnabled, setFocusModeEnabled] = useState(false);

  // Scroll state
  const [showScrollChatList, setShowScrollChatList] = useState(false);
  const [showScrollMessages, setShowScrollMessages] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);

  // Refs
  const chatListRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Re-render tick for relative times
  useEffect(() => {
    const id = window.setInterval(() => setTimeTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Cache mutation helpers
  const mutateMessages = useCallback((updater: (old: { messages: Message[], total: number } | undefined) => { messages: Message[], total: number } | undefined) => {
    if (!selectedChat?.id) return;
    queryClient.setQueryData(messageKeys.messages(selectedChat.id), (old: CacheData | undefined) => {
      if (!old || !old.pages) return old;
      const flatMessages = old.pages.flatMap((p) => p.messages);
      const updated = updater({ messages: flatMessages, total: old.pages[0]?.total || 0 });
      if (!updated) return old;
      return redistributeMessagesToPages(old, updated);
    });
  }, [selectedChat?.id, queryClient]);

  const mutateChats = useCallback((updater: (old: Chat[] | undefined) => Chat[] | undefined) => {
    queryClient.setQueryData(messageKeys.chats(), (old: Chat[] | undefined) => {
      if (!old) return old;
      return updater(old);
    });
  }, [queryClient]);

  // Scroll persistence
  useScrollPersistence('/messages');
  useElementScrollPersistence(chatListRef as React.MutableRefObject<HTMLElement | null>, 'messages_list');
  useElementScrollPersistence(messagesRef as React.MutableRefObject<HTMLElement | null>, selectedChat ? `messages_thread_${selectedChat.id}` : 'messages_thread_none');

  const scrollMessagesToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior });
    }, 100);
  }, []);

  const handleMessagesScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const atBottom = scrollHeight - scrollTop - clientHeight < 100;
    setIsAtBottom(atBottom);
    setShowScrollMessages(!atBottom);
    if (scrollTop === 0 && hasNextPageRef.current && !isFetchingNextPageRef.current) {
      fetchNextPageRef.current();
    }
  }, []);

  const handleChatListScroll = useCallback(() => {
    const el = chatListRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 100;
    setShowScrollChatList(!atBottom);
  }, []);

  const scrollChatListToBottom = useCallback(() => {
    const el = chatListRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  // Page state persistence
  const [getMsgState, setMsgState] = usePageStatePersistence('messages_page', { searchTerm: '' });
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const s = getMsgState();
    if (s?.searchTerm) setSearchTerm(s.searchTerm);
  }, [getMsgState]);

  useEffect(() => {
    setMsgState({ searchTerm });
  }, [searchTerm, setMsgState]);

  // Data hooks
  const { data: chats = [], isLoading: loading, error: chatsError, refetch } = useChats();

  const {
    activeTab, setActiveTab, archivedChats, loadingArchived, loadArchivedChats, handleUnarchiveChat
  } = useArchivedChats(useCallback(() => { refetch(); }, [refetch]));

  useEffect(() => {
    if (activeTab === 'archived') loadArchivedChats();
  }, [activeTab, loadArchivedChats]);

  // Auto-select chat from query param
  useEffect(() => {
    const chatId = searchParams.get('chat');
    if (chatId && chats && chats.length > 0 && !selectedChat) {
      const chatToSelect = chats.find((c: Chat) => c.id === chatId);
      if (chatToSelect) setSelectedChat(chatToSelect);
    }
  }, [searchParams, chats, selectedChat]);

  // Socket & status
  const [typingUsers, setTypingUsers] = useState<{ [conversationId: string]: boolean }>({});
  const [chatStatus, setChatStatus] = useState<ChatStatus | null>(null);

  useConversationSocket({
    selectedChat, isSocketConnected, userId: user?.id,
    isAtBottom, scrollToBottom: scrollMessagesToBottom,
    setTypingUsers, setChatStatus
  });

  const canOpenRoom = useMemo(() => {
    if (selectedChat?.type === 'group') return true;
    return selectedChat?.type === 'individual' && chatStatus?.canSend === true;
  }, [selectedChat?.type, chatStatus?.canSend]);

  // Messages data
  const {
    data: messagesData, isLoading: loadingMessages, refetch: refetchMessages,
    fetchNextPage, hasNextPage, isFetchingNextPage
  } = useMessages(selectedChat?.id || '', !!selectedChat);

  // Stable refs for scroll handler (avoids re-creating handleMessagesScroll)
  const hasNextPageRef = useRef(hasNextPage);
  const isFetchingNextPageRef = useRef(isFetchingNextPage);
  const fetchNextPageRef = useRef(fetchNextPage);
  useEffect(() => { hasNextPageRef.current = hasNextPage; }, [hasNextPage]);
  useEffect(() => { isFetchingNextPageRef.current = isFetchingNextPage; }, [isFetchingNextPage]);
  useEffect(() => { fetchNextPageRef.current = fetchNextPage; }, [fetchNextPage]);

  const messages = useMemo(() => {
    const rawMessages = (messagesData as { messages?: Message[] })?.messages || [];
    return [...rawMessages].sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());
  }, [messagesData]);

  const filteredMessages = useMemo(() => {
    if (!messageSearchTerm.trim()) return messages;
    const term = messageSearchTerm.toLowerCase();
    return messages.filter((m: Message) => {
      const sender = m.sender as Record<string, string> | undefined;
      return m.content?.toLowerCase().includes(term) ||
        sender?.username?.toLowerCase().includes(term) ||
        sender?.nickname?.toLowerCase().includes(term) ||
        sender?.name?.toLowerCase().includes(term);
    });
  }, [messages, messageSearchTerm]);

  // Auto-scroll on message count change
  const prevCountRef = useRef(messages.length);
  useEffect(() => {
    const count = messages.length;
    if (count > 0 && (prevCountRef.current === 0 || isAtBottom)) {
      scrollMessagesToBottom(prevCountRef.current === 0 ? 'auto' : 'smooth');
    }
    prevCountRef.current = count;
  }, [messages.length, isAtBottom, scrollMessagesToBottom]);

  // Moderation
  const {
    handleRemovePartner, handleClearChatForMe, handleBlockUser, handleReportUser
  } = useModerationActions({
    selectedChat, setSelectedChat, requireVerified, refreshPartnerState,
    setChatStatus, refetchChats: refetch, mutateChats, t
  });

  // Search & sort
  const searchedChats = useOptimizedSearch(chats || [], searchTerm, ['participantNames', 'lastMessage'], { fuzzyMatch: true });

  const sortedChats = useMemo(() => {
    let filtered = [...searchedChats];
    if (filterCategory !== 'all') {
      filtered = filtered.filter((chat: Chat) => (chat.userSettings?.category || 'general') === filterCategory);
    }
    filtered = filtered.filter((chat: Chat) => !chat.userSettings?.isArchived);
    return filtered.sort((a: Chat, b: Chat) => {
      const aPinned = a.userSettings?.isPinned || false;
      const bPinned = b.userSettings?.isPinned || false;
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      if (sortBy === 'unread') {
        const aUnread = a.unreadCount || 0;
        const bUnread = b.unreadCount || 0;
        if (aUnread > 0 && bUnread === 0) return -1;
        if (aUnread === 0 && bUnread > 0) return 1;
      }
      const aTime = a.lastMessage?.timestamp ? new Date(a.lastMessage.timestamp).getTime() : 0;
      const bTime = b.lastMessage?.timestamp ? new Date(b.lastMessage.timestamp).getTime() : 0;
      return bTime - aTime;
    });
  }, [searchedChats, sortBy, filterCategory]);

  // Composer
  const {
    messageInput, handleInputChange, handleSendMessage, isRecording, setIsRecording
  } = useMessageComposer({
    selectedChatId: selectedChat?.id, user, chatStatus, checkRestriction, t,
    mutateMessages, mutateChats, scrollMessagesToBottom, trackAction
  });

  // Voice recording
  const { startRecording, sendRecording, cancelRecording, analyserRef, elapsedMs } = useVoiceRecording({
    selectedChatId: selectedChat?.id, checkRestriction, refetchMessages, t, setIsRecording
  });

  // Retry failed message
  const handleRetryMessage = useCallback(async (failedMsg: Message) => {
    if (!selectedChat || !user?.id) return;
    const content = failedMsg.content;
    const failedId = failedMsg.id;
    mutateMessages((prev) => {
      if (!prev) return prev;
      return { ...prev, messages: prev.messages.map((m: Message) => m.id === failedId ? { ...m, status: 'sending' } as Message : m) };
    });
    try {
      const sentMessage = await dataService.sendMessage(selectedChat.id, content);
      if (sentMessage) {
        mutateMessages((prev) => {
          if (!prev) return prev;
          return { ...prev, messages: prev.messages.map((m: Message) => m.id === failedId ? { ...sentMessage, status: 'sent' } as Message : m) };
        });
        refetch();
      }
    } catch {
      mutateMessages((prev) => {
        if (!prev) return prev;
        return { ...prev, messages: prev.messages.map((m: Message) => m.id === failedId ? { ...m, status: 'failed' } as Message : m) };
      });
    }
  }, [selectedChat, user, mutateMessages, refetch]);

  // Chat selection
  const handleChatSelect = useCallback((chat: Chat) => {
    setSelectedChat(chat);
    setShowChatMenu(null);
  }, []);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = () => { if (showChatMenu) setShowChatMenu(null); };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [showChatMenu]);

  // Create or join room
  const handleCreateRoom = useCallback(async (chat: Chat) => {
    if (!checkRestriction('createRoom')) return;
    if (chat.type === 'individual' && chatStatus?.canSend === false) {
      alert(t('errors.dmBlockedTitle'));
      return;
    }
    try {
      const other = chat.type === 'individual' ? resolveOtherParticipant(chat, user?.id) : null;
      const userName = user?.nickname || user?.username || '';
      const otherName = other?.name || '';
      const roomTitle = chat.type === 'group'
        ? (chat.name || t('messages.groupRoomInvite') || 'Group Room')
        : (userName && otherName ? `${userName} × ${otherName}` : otherName || userName || 'Room');

      // Backend handles: dedup, invite message creation, and notifications atomically
      const resp = await apiService.createInstantMeeting({ conversationId: chat.id, title: roomTitle });
      const roomId = extractRoomId(resp);
      if (!roomId) {
        const errTitle = t('errors.failedToCreateRoom') || 'Failed to create room';
        alert(`${errTitle}. Room ID missing from response.`);
        return;
      }

      navigate(`/meeting/${encodeURIComponent(roomId)}`);
      setShowChatMenu(null);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } }, friendly?: string, message?: string };
      const errorMsg = err?.response?.data?.error?.message || err?.friendly || err?.message || t('errors.failedToCreateRoom');
      alert(errorMsg);
    }
  }, [user, chatStatus, checkRestriction, t, navigate]);

  return {
    selectedChat, setSelectedChat, user, t, navigate, isLimited,
    chats, sortedChats, loading, refetch, chatsError,
    activeTab, setActiveTab, archivedChats, loadingArchived, handleUnarchiveChat,
    messages, filteredMessages, loadingMessages, refetchMessages,
    fetchNextPage, hasNextPage, isFetchingNextPage,
    chatStatus, typingUsers, canOpenRoom, isSocketConnected,
    searchTerm, setSearchTerm, showSearch, setShowSearch,
    messageSearchTerm, setMessageSearchTerm,
    chatListRef, messagesRef, messagesEndRef,
    handleMessagesScroll, handleChatListScroll,
    scrollMessagesToBottom, scrollChatListToBottom,
    showScrollChatList, showScrollMessages,
    showCreateGroup, setShowCreateGroup,
    showGroupInfo, setShowGroupInfo,
    showMediaZone, setShowMediaZone,
    showChatMenu, setShowChatMenu,
    showInviteToSession, setShowInviteToSession,
    showActionsMenu, setShowActionsMenu,
    showBlockedContacts, setShowBlockedContacts,
    showConfirmRemovePartner, setShowConfirmRemovePartner,
    showConfirmClearChat, setShowConfirmClearChat,
    showConfirmBlock, setShowConfirmBlock,
    showReportModal, setShowReportModal,
    sortBy, setSortBy, filterCategory, setFilterCategory,
    focusModeEnabled, setFocusModeEnabled,
    messageInput, handleInputChange, handleSendMessage,
    isRecording, startRecording, sendRecording, cancelRecording, analyserRef, elapsedMs,
    handleChatSelect, handleCreateRoom, handleRetryMessage,
    handleRemovePartner, handleClearChatForMe, handleBlockUser, handleReportUser,
    mutateChats, timeTick, checkRestriction, trackAction,
  };
}
