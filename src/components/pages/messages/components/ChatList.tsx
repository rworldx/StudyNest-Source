import React from 'react';
import Icon from '../../../ui/Icon';
import { Chat } from '../../../../types';
import { ChatStatus } from '../../../../types/message';
import { apiService } from '../../../../services/api';
import { resolveOtherParticipant } from '../utils/messageUtils';
import ChatListItem from './ChatListItem';
import MessagesActionsMenu from '../../../common/MessagesActionsMenu';
import DataRegion from '../../../common/DataRegion';
import { ConversationListSkeleton } from '../../../common/Skeletons';

interface ChatListProps {
  sortedChats: Chat[];
  archivedChats: Chat[];
  selectedChat: Chat | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  loading: boolean;
  loadingArchived: boolean;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  showChatMenu: string | null;
  setShowChatMenu: (v: string | null) => void;
  chatListRef: React.RefObject<HTMLDivElement | null>;
  handleChatListScroll: () => void;
  scrollChatListToBottom: () => void;
  showScrollChatList: boolean;
  handleChatSelect: (chat: Chat) => void;
  handleCreateRoom: (chat: Chat) => void;
  handleUnarchiveChat: (chatId: string) => void;
  setShowCreateGroup: (v: boolean) => void;
  setShowInviteToSession: (v: string | null) => void;
  setShowConfirmClearChat: (v: string | null) => void;
  setShowConfirmRemovePartner: (v: string | null) => void;
  setShowConfirmBlock: (v: string | null) => void;
  showActionsMenu: boolean;
  setShowActionsMenu: (v: boolean) => void;
  setShowBlockedContacts: (v: boolean) => void;
  sortBy: 'recent' | 'unread' | 'pinned';
  setSortBy: (v: 'recent' | 'unread' | 'pinned') => void;
  filterCategory: 'all' | 'general' | 'study' | 'personal' | 'work';
  setFilterCategory: (v: 'all' | 'general' | 'study' | 'personal' | 'work') => void;
  focusModeEnabled: boolean;
  setFocusModeEnabled: (v: boolean) => void;
  chatStatus: ChatStatus | null;
  canOpenRoom: boolean | undefined;
  userId: string | undefined;
  navigate: (path: string) => void;
  refetch: () => void;
  timeTick: number;
  t: (key: string) => string;
}

const ChatList: React.FC<ChatListProps> = (props) => {
  const {
    sortedChats, archivedChats, selectedChat, activeTab, setActiveTab,
    loading, loadingArchived, searchTerm, setSearchTerm,
    showChatMenu, setShowChatMenu, chatListRef, handleChatListScroll,
    scrollChatListToBottom, showScrollChatList, handleChatSelect,
    handleCreateRoom, handleUnarchiveChat, setShowCreateGroup,
    setShowInviteToSession, setShowConfirmClearChat, setShowConfirmRemovePartner,
    setShowConfirmBlock, showActionsMenu, setShowActionsMenu,
    setShowBlockedContacts, sortBy, setSortBy, filterCategory, setFilterCategory,
    focusModeEnabled, setFocusModeEnabled, chatStatus, canOpenRoom,
    userId, navigate, refetch, timeTick, t,
  } = props;

  return (
    <div className="w-full md:w-[340px] lg:w-[380px] flex flex-col glass-messages-sidebar rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-4 border-b border-white/10 dark:border-white/5">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold text-brown-900 dark:text-white">
            {t('messages.messages')}
          </h1>
          <div className="flex items-center gap-1 relative">
            <button
              onClick={() => setShowCreateGroup(true)}
              className="p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors"
              aria-label={t('messages.newGroup') || "Create Group"}
            >
              <Icon name="users-plus" className="h-5 w-5" />
            </button>
            <button
              onClick={() => setShowActionsMenu(!showActionsMenu)}
              className={`p-2 rounded-full transition-colors ${showActionsMenu ? 'bg-white/20 dark:bg-white/10' : 'hover:bg-white/10 dark:hover:bg-white/5'} text-brown-600 dark:text-white/70`}
              aria-label={t('messages.chatMenu') || "Menu"}
            >
              <Icon name="ellipsis-h" className="h-5 w-5" />
            </button>
            <MessagesActionsMenu
              isOpen={showActionsMenu}
              onClose={() => setShowActionsMenu(false)}
              onMarkAllRead={async () => {
                try { await apiService.markAllConversationsRead(); refetch(); }
                catch (e) { console.error('Failed to mark all as read:', e); }
              }}
              onArchiveAll={async () => {
                try {
                  const result = await apiService.archiveAllConversations(30);
                  if (result.archivedCount > 0) refetch();
                } catch (e) { console.error('Failed to archive conversations:', e); }
              }}
              onSortChange={(newSort) => { setSortBy(newSort); localStorage.setItem('messages_sortBy', newSort); }}
              onFilterChange={(newFilter) => { setFilterCategory(newFilter); localStorage.setItem('messages_filterCategory', newFilter); }}
              onFocusModeToggle={async (enabled) => {
                try { await apiService.toggleFocusMode(enabled); setFocusModeEnabled(enabled); }
                catch (e) { console.error('Failed to toggle focus mode:', e); }
              }}
              onOpenBlockedContacts={() => setShowBlockedContacts(true)}
              currentSort={sortBy}
              currentFilter={filterCategory}
              focusModeEnabled={focusModeEnabled}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-3">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium transition-all duration-200 ${activeTab === 'all'
              ? 'bg-brown-600 text-white shadow-md'
              : 'bg-white/10 dark:bg-white/5 text-brown-600 dark:text-white/70 hover:bg-white/20 dark:hover:bg-white/10'}`}
          >
            {t('messages.allChats') || 'All Chats'}
          </button>
          <button
            onClick={() => setActiveTab('archived')}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium transition-all duration-200 flex items-center justify-center gap-2 ${activeTab === 'archived'
              ? 'bg-brown-600 text-white shadow-md'
              : 'bg-white/10 dark:bg-white/5 text-brown-600 dark:text-white/70 hover:bg-white/20 dark:hover:bg-white/10'}`}
          >
            <Icon name="archive" className="h-4 w-4" />
            {t('messages.archived') || 'Archived'}
            {archivedChats.length > 0 && (
              <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-xs flex items-center justify-center ${activeTab === 'archived' ? 'bg-white/20' : 'bg-brown-200 dark:bg-white/20'}`}>
                {archivedChats.length}
              </span>
            )}
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brown-500 dark:text-white/50" />
          <input
            type="text"
            placeholder={activeTab === 'archived' ? (t('messages.searchArchived') || 'Search archived...') : t('messages.searchConversations')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-xl text-brown-900 dark:text-white text-sm placeholder-brown-400 dark:placeholder-white/40 focus:outline-none focus:border-white/20 transition-colors"
          />
        </div>
      </div>

      {/* Chat List */}
      <div ref={chatListRef} className="flex-1 overflow-y-auto relative" onScroll={handleChatListScroll}>
        <DataRegion
          isLoading={loading || (activeTab === 'archived' && loadingArchived)}
          hasData={activeTab === 'all' ? sortedChats.length > 0 : archivedChats.length > 0}
          skeleton={<div className="p-4"><ConversationListSkeleton count={8} /></div>}
          empty={
            activeTab === 'all' ? (
              <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <Icon name="chat" className="h-16 w-16 text-brown-400 dark:text-white/30 mb-4" />
                <h3 className="text-lg font-semibold text-brown-800 dark:text-white mb-2">{t('messages.noConversations')}</h3>
                <p className="text-brown-500 dark:text-white/50 text-sm">{t('messages.startConversation')}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-brown-100 dark:bg-white/10 flex items-center justify-center mb-4">
                  <Icon name="archive" className="h-8 w-8 text-brown-400 dark:text-white/30" />
                </div>
                <h3 className="text-lg font-semibold text-brown-800 dark:text-white mb-2">{t('messages.noArchivedChats') || 'No Archived Chats'}</h3>
                <p className="text-brown-500 dark:text-white/50 text-sm">{t('messages.archiveHint') || 'Archived chats will appear here'}</p>
              </div>
            )
          }
        >
          {activeTab === 'all' ? (
            <div className="p-2 space-y-1">
              {sortedChats.map((chat) => (
                <ChatListItem
                  key={chat.id}
                  chat={chat}
                  isSelected={selectedChat?.id === chat.id}
                  onClick={() => handleChatSelect(chat)}
                  currentUserId={userId}
                  t={t}
                  showMenu={showChatMenu === chat.id}
                  onMenuToggle={() => setShowChatMenu(showChatMenu === chat.id ? null : chat.id)}
                  onCreateRoom={() => handleCreateRoom(chat)}
                  onViewProfile={() => {
                    const other = resolveOtherParticipant(chat, userId);
                    if (other?.id) navigate(`/profile/${other.id}`);
                  }}
                  onInviteToSession={() => setShowInviteToSession(chat.id)}
                  onClearChat={() => setShowConfirmClearChat(chat.id)}
                  onRemovePartner={() => setShowConfirmRemovePartner(resolveOtherParticipant(chat, userId)?.id || '')}
                  onAddPartner={() => {
                    const other = resolveOtherParticipant(chat, userId);
                    if (other?.id) navigate(`/profile/${other.id}`);
                  }}
                  onBlockUser={() => setShowConfirmBlock(resolveOtherParticipant(chat, userId)?.id || '')}
                  chatStatus={selectedChat?.id === chat.id ? (chatStatus ?? undefined) : undefined}
                  canOpenRoom={selectedChat?.id === chat.id ? canOpenRoom : undefined}
                  timeTick={timeTick}
                />
              ))}
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {archivedChats.map((chat) => (
                <div key={chat.id} className="relative group">
                  <ChatListItem
                    chat={chat}
                    isSelected={selectedChat?.id === chat.id}
                    onClick={() => handleChatSelect(chat)}
                    currentUserId={userId}
                    t={t}
                    showMenu={false}
                    onMenuToggle={() => {}}
                    onCreateRoom={() => {}}
                    onViewProfile={() => {}}
                    onInviteToSession={() => {}}
                    onClearChat={() => setShowConfirmClearChat(chat.id)}
                    onRemovePartner={() => setShowConfirmRemovePartner(resolveOtherParticipant(chat, userId)?.id || '')}
                    onAddPartner={() => {
                      const other = resolveOtherParticipant(chat, userId);
                      if (other?.id) navigate(`/profile/${other.id}`);
                    }}
                    onBlockUser={() => setShowConfirmBlock(resolveOtherParticipant(chat, userId)?.id || '')}
                    chatStatus={selectedChat?.id === chat.id ? (chatStatus ?? undefined) : undefined}
                    timeTick={timeTick}
                  />
                  <button
                    onClick={(e) => { e.stopPropagation(); handleUnarchiveChat(chat.id); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 px-3 py-1.5 bg-brown-600 text-white text-xs font-medium rounded-lg shadow-md hover:bg-brown-700 transition-all duration-200"
                  >
                    {t('messages.unarchive') || 'Unarchive'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </DataRegion>
        {showScrollChatList && (
          <button
            onClick={scrollChatListToBottom}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 w-8 h-8 bg-brown-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-brown-700 transition-all z-10"
            aria-label="Scroll to bottom"
          >
            <Icon name="chevron-down" className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default ChatList;
