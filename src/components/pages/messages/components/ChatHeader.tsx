import React from 'react';
import Icon from '../../../ui/Icon';
import { Chat } from '../../../../types';
import { resolveOtherParticipant } from '../utils/messageUtils';

interface ChatHeaderProps {
  selectedChat: Chat;
  userId: string | undefined;
  typingUsers: { [conversationId: string]: boolean };
  canOpenRoom: boolean;
  showSearch: boolean;
  setShowSearch: (v: boolean | ((s: boolean) => boolean)) => void;
  messageSearchTerm: string;
  setMessageSearchTerm: (v: string) => void;
  handleCreateRoom: (chat: Chat) => void;
  setShowGroupInfo: (v: boolean) => void;
  navigate: (path: string) => void;
  t: (key: string) => string;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
  selectedChat, userId, typingUsers, canOpenRoom,
  showSearch, setShowSearch, messageSearchTerm, setMessageSearchTerm,
  handleCreateRoom, setShowGroupInfo, navigate, t,
}) => (
  <>
    <div className="glass-messages-header px-4 py-3 flex items-center justify-between">
      <div className="flex items-center">
        <div
          className="relative flex-shrink-0 mr-3 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => {
            if (selectedChat.type === 'individual') {
              const other = resolveOtherParticipant(selectedChat, userId);
              if (other?.id) navigate(`/profile/${other.id}`);
            } else {
              setShowGroupInfo(true);
            }
          }}
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white font-medium overflow-hidden shadow-sm">
            {selectedChat.type === 'group' ? (
              selectedChat.avatarUrl ? <img src={selectedChat.avatarUrl} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt={selectedChat.name} className="w-full h-full object-cover" /> : <Icon name="users" className="h-5 w-5" />
            ) : (() => {
              const other = resolveOtherParticipant(selectedChat, userId);
              return other?.avatar ? <img src={other.avatar} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt={other.name} className="w-full h-full object-cover" /> : (other?.name?.[0]?.toUpperCase() || 'U');
            })()}
          </div>
          {selectedChat.type === 'individual' && (
            <span
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ring-white dark:ring-brown-800 shadow-sm
              ${selectedChat.isOnline ? 'bg-green-500' : 'bg-gray-400'}`}
            />
          )}
        </div>
        <div className="flex flex-col min-w-0">
          <h2 className="font-semibold text-brown-900 dark:text-white truncate text-sm sm:text-base leading-tight">
            {selectedChat.type === 'group'
              ? selectedChat.name
              : (resolveOtherParticipant(selectedChat, userId)?.name || 'User')}
          </h2>
          <div className="flex flex-col">
            <div className="text-[10px] sm:text-[11px] font-medium leading-tight">
              {typingUsers[selectedChat.id] ? (
                <span className="text-brown-600 dark:text-brown-400 italic animate-pulse">
                  {t('messages.typing') || 'typing...'}
                </span>
              ) : selectedChat.type === 'individual' ? (
                <span className="text-brown-400 dark:text-white/40 truncate">
                  @{resolveOtherParticipant(selectedChat, userId)?.username || resolveOtherParticipant(selectedChat, userId)?.name?.toLowerCase().replace(/\s+/g, '')}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => handleCreateRoom(selectedChat)}
          disabled={!canOpenRoom}
          className="p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title={canOpenRoom ? (t('messages.joinRoom') || 'Join Room') : (t('dm.notPartnersBanner') || 'Partners only')}
        >
          <Icon name="video" className="h-5 w-5" />
        </button>
        <button
          onClick={() => setShowSearch(s => !s)}
          className={`p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 transition-colors ${showSearch ? 'text-brown-900 bg-white/20' : 'text-brown-600 dark:text-white/70'}`}
          aria-label={t('common.search') || "Search"}
        >
          <Icon name="search" className="h-5 w-5" />
        </button>
        <button
          onClick={() => setShowGroupInfo(true)}
          className="p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors"
        >
          <Icon name="ellipsis-h" className="h-5 w-5" />
        </button>
      </div>
    </div>

    {/* Chat Search UI */}
    {showSearch && (
      <div className="px-4 py-2 border-b border-white/10 glass-messages-header flex items-center gap-2 animate-in slide-in-from-top duration-200">
        <Icon name="search" className="h-4 w-4 text-brown-400" />
        <input
          type="text"
          value={messageSearchTerm}
          onChange={(e) => setMessageSearchTerm(e.target.value)}
          placeholder={t('messages.searchMessages') || 'Search messages...'}
          className="flex-1 bg-transparent border-none focus:outline-none text-sm text-brown-900 dark:text-white placeholder-brown-400"
          autoFocus
        />
        {messageSearchTerm ? (
          <button onClick={() => setMessageSearchTerm('')} className="p-1 hover:bg-white/10 rounded-full">
            <Icon name="x" className="h-3.5 w-3.5 text-brown-400" />
          </button>
        ) : (
          <button onClick={() => setShowSearch(false)} className="text-[11px] font-medium text-brown-400 hover:text-brown-600 transition-colors ml-1 uppercase tracking-tight">
            {t('common.cancel')}
          </button>
        )}
      </div>
    )}
  </>
);

export default ChatHeader;
