import { Chat, Message } from '../../../types';
import { ChatStatus } from '../../../types/message';
import React from 'react';

export interface MessagesPageState {
  // Core selection
  selectedChat: Chat | null;
  setSelectedChat: (chat: Chat | null) => void;

  // User & language
  user: { id?: string } | null;
  t: (key: string) => string;
  navigate: (path: string) => void;
  isLimited: boolean;

  // Chat data
  chats: Chat[];
  sortedChats: Chat[];
  loading: boolean;
  refetch: () => void;

  // Archived
  activeTab: string;
  setActiveTab: (tab: string) => void;
  archivedChats: Chat[];
  loadingArchived: boolean;
  handleUnarchiveChat: (chatId: string) => void;

  // Messages
  messages: Message[];
  filteredMessages: Message[];
  loadingMessages: boolean;
  refetchMessages: () => void;
  fetchNextPage: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;

  // Chat status & socket
  chatStatus: ChatStatus | null;
  typingUsers: { [conversationId: string]: boolean };
  canOpenRoom: boolean;
  isSocketConnected: boolean;

  // Search
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  showSearch: boolean;
  setShowSearch: (v: boolean | ((s: boolean) => boolean)) => void;
  messageSearchTerm: string;
  setMessageSearchTerm: (v: string) => void;

  // Scroll
  chatListRef: React.RefObject<HTMLDivElement | null>;
  messagesRef: React.RefObject<HTMLDivElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  handleMessagesScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  handleChatListScroll: () => void;
  scrollMessagesToBottom: (behavior?: ScrollBehavior) => void;
  scrollChatListToBottom: () => void;
  showScrollChatList: boolean;
  showScrollMessages: boolean;

  // Modals & overlays
  showCreateGroup: boolean;
  setShowCreateGroup: (v: boolean) => void;
  showGroupInfo: boolean;
  setShowGroupInfo: (v: boolean) => void;
  showMediaZone: boolean;
  setShowMediaZone: (v: boolean | ((s: boolean) => boolean)) => void;
  showChatMenu: string | null;
  setShowChatMenu: (v: string | null) => void;
  showInviteToSession: string | null;
  setShowInviteToSession: (v: string | null) => void;
  showActionsMenu: boolean;
  setShowActionsMenu: (v: boolean) => void;
  showBlockedContacts: boolean;
  setShowBlockedContacts: (v: boolean) => void;
  showConfirmRemovePartner: string | null;
  setShowConfirmRemovePartner: (v: string | null) => void;
  showConfirmClearChat: string | null;
  setShowConfirmClearChat: (v: string | null) => void;
  showConfirmBlock: string | null;
  setShowConfirmBlock: (v: string | null) => void;
  showReportModal: string | null;
  setShowReportModal: (v: string | null) => void;

  // Sort & filter
  sortBy: 'recent' | 'unread' | 'pinned';
  setSortBy: (v: 'recent' | 'unread' | 'pinned') => void;
  filterCategory: 'all' | 'general' | 'study' | 'personal' | 'work';
  setFilterCategory: (v: 'all' | 'general' | 'study' | 'personal' | 'work') => void;
  focusModeEnabled: boolean;
  setFocusModeEnabled: (v: boolean) => void;

  // Composer
  messageInput: string;
  handleInputChange: (value: string) => void;
  handleSendMessage: () => void;

  // Voice
  isRecording: boolean;
  startRecording: () => void;
  sendRecording: () => void;
  cancelRecording: () => void;
  analyserRef: React.RefObject<AnalyserNode | null>;
  elapsedMs: number;

  // Handlers
  handleChatSelect: (chat: Chat) => void;
  handleCreateRoom: (chat: Chat) => void;
  handleRetryMessage: (msg: Message) => void;
  handleRemovePartner: (userId: string) => void;
  handleClearChatForMe: (chatId: string) => void;
  handleBlockUser: (userId: string) => void;
  handleReportUser: (userId: string) => void;
  mutateChats: (updater: (old: Chat[] | undefined) => Chat[] | undefined) => void;

  // Misc
  timeTick: number;
  chatsError: unknown;
}
