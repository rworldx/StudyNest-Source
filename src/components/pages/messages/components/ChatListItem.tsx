import React, { useMemo, useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon, { IconName } from '../../../ui/Icon';
import { Chat, Message } from '../../../../types';
import {
  resolveOtherParticipant,
  toMessageText,
  looksLikeKey,
  isFromMe,
  safeT
} from '../utils/messageUtils';
import { ChatStatus } from '../../../../types/message';

interface ChatListItemProps {
  chat: Chat;
  isSelected: boolean;
  onClick: () => void;
  currentUserId?: string;
  t: (key: string) => string;
  showMenu?: boolean;
  onMenuToggle?: () => void;
  onCreateRoom?: () => void;
  onViewProfile?: () => void;
  onInviteToSession?: () => void;
  onClearChat?: () => void;
  onRemovePartner?: () => void;
  onAddPartner?: () => void;
  onBlockUser?: () => void;
  chatStatus?: ChatStatus | null;
  isTyping?: boolean;
  canOpenRoom?: boolean;
  timeTick?: number;
}

const ChatListItem: React.FC<ChatListItemProps> = React.memo(({ 
  chat, 
  isSelected, 
  onClick,
  currentUserId,
  t,
  showMenu, 
  onMenuToggle, 
  onCreateRoom, 
  onViewProfile, 
  onInviteToSession, 
  onClearChat, 
  onRemovePartner, 
  onAddPartner, 
  onBlockUser,
  chatStatus, 
  isTyping, 
  canOpenRoom, 
  timeTick
}) => {
  const otherParticipant = useMemo(() =>
    chat.type === 'individual' ? resolveOtherParticipant(chat, currentUserId) : null
    , [chat, currentUserId]);

  const isOtherOnline = !!otherParticipant?.isOnline;

  // Portal dropdown positioning
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<'down' | 'up'>('down');
  useEffect(() => {
    if (showMenu && menuBtnRef.current) {
      const rect = menuBtnRef.current.getBoundingClientRect();
      const dropW = 200;
      let left = rect.right - dropW;
      if (left < 8) left = 8;
      // If near bottom, open upward
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 250) {
        setMenuAnchor('up');
        setMenuPos({ top: rect.top - 4, left });
      } else {
        setMenuAnchor('down');
        setMenuPos({ top: rect.bottom + 4, left });
      }
    }
  }, [showMenu]);

  const renderPreviewContent = (message: Message | null | undefined) => {
    if (!message) return '';

    // System / invite messages
    if (message.type === 'system') {
      if (message.subtype === 'invite' || message.subtype === 'session_invite' || message.subtype === 'room_invite') {
        const kind = (message.meta?.kind as string) || message.subtype?.replace('_invite', '') || 'room';
        return t(`messages.preview.invite.${kind}`) || (kind === 'room' ? '📹 Room invite' : kind === 'session' ? '📅 Session invite' : '📝 Note shared');
      }
      const raw = toMessageText(message.content);
      return raw;
    }

    // Non-text message types
    if (message.type === 'voice') return t('messages.preview.voice') || '🎤 Voice message';
    if (message.type === 'image') return t('messages.preview.image') || '📷 Photo';
    if (message.type === 'file') {
      const mimeType = (message.meta?.mimeType as string) || '';
      const fileName = (message.meta?.fileName as string) || message.content || '';
      if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(fileName)) {
        return t('messages.preview.image') || '📷 Photo';
      }
      if (mimeType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(fileName)) {
        return t('messages.preview.video') || '🎬 Video';
      }
      return t('messages.preview.file') || '📎 File';
    }

    const raw = toMessageText(message.content);
    if (!raw) return '';
    const maybeTranslated = looksLikeKey(raw) ? (t(raw) || raw) : raw;
    return maybeTranslated;
  };

  const timeAgo = useMemo(() => {
    if (!chat.lastMessage?.timestamp) return '';

    // timeTick is used to trigger re-memoization for relative time
    const _tick = timeTick;
    if (_tick === -1) console.log('refreshing');

    const msgDate = new Date(chat.lastMessage.timestamp);
    const now = new Date();
    const timeStr = msgDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Same day → show time (e.g. "2:30 PM")
    const isToday = msgDate.toDateString() === now.toDateString();
    if (isToday) return timeStr;

    // Yesterday
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (msgDate.toDateString() === yesterday.toDateString()) return t('messages.time.yesterday') || 'Yesterday';

    // Same week → day name (e.g. "Monday")
    const diffDays = Math.floor((now.getTime() - msgDate.getTime()) / 86400000);
    if (diffDays < 7) return msgDate.toLocaleDateString([], { weekday: 'long' });

    // Older → short date (e.g. "3/15/26")
    return msgDate.toLocaleDateString([], { day: 'numeric', month: 'numeric', year: '2-digit' });
  }, [chat.lastMessage?.timestamp, timeTick, t]);
  const getMenuActions = (): MenuAction[] => {
    const actions: MenuAction[] = [];

    if (chat.type === 'individual') {
      actions.push({
        label: safeT(t, 'profile.viewProfile', 'View Profile'),
        icon: 'user',
        onClick: () => onViewProfile?.()
      });
    }

    actions.push({
      label: safeT(t, 'messages.joinRoom', 'Join Room'),
      icon: 'video',
      onClick: () => onCreateRoom?.(),
      disabled: !canOpenRoom && chat.type === 'individual'
    });

    actions.push({
      label: safeT(t, 'sessions.inviteToSession', 'Invite to Session'),
      icon: 'calendar',
      onClick: () => onInviteToSession?.(),
      disabled: !canOpenRoom && chat.type === 'individual'
    });

    actions.push({ type: 'divider', label: '', icon: 'ellipsis-h', onClick: () => {} });

    actions.push({
      label: safeT(t, 'messages.clearChat', 'Clear Chat'),
      icon: 'trash',
      onClick: () => onClearChat?.(),
      variant: 'danger'
    });

    if (chat.type === 'individual') {
      actions.push({
        label: safeT(t, 'messages.blockUser', 'Block User'),
        icon: 'no-symbol',
        onClick: () => onBlockUser?.(),
        variant: 'danger'
      });

      const isPartners = chatStatus?.canSend === true || chatStatus?.reason === 'ok';
      const isNotPartners = chatStatus?.reason === 'not_partners';

      if (isNotPartners && onAddPartner) {
        actions.push({
          label: safeT(t, 'profile.sendPartnerRequest', 'Send Partner Request'),
          icon: 'user-plus',
          onClick: onAddPartner,
          variant: 'primary'
        });
      } else if ((isPartners || !chatStatus) && onRemovePartner) {
        actions.push({
          label: safeT(t, 'profile.removePartner', 'Remove Partner'),
          icon: 'user-minus',
          onClick: onRemovePartner,
          variant: 'danger'
        });
      }
    }

    return actions;
  };

  return (
    <div
      className={`relative group flex items-center p-3 rounded-xl cursor-pointer transition-all duration-200 ${isSelected
        ? 'bg-brown-100 dark:bg-brown-800/80 shadow-sm'
        : 'hover:bg-brown-50/80 dark:hover:bg-white/5'
        }`}
      onClick={onClick}
    >
      <div className="relative flex-shrink-0">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white font-medium overflow-hidden">
          {chat.type === 'group' ? (
            chat.avatarUrl ? <img src={chat.avatarUrl} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt={chat.name} className="w-full h-full object-cover" /> : <Icon name="users" className="h-5 w-5" />
          ) : (
            otherParticipant?.avatar ? <img src={otherParticipant.avatar} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt={otherParticipant.name} className="w-full h-full object-cover" /> : (otherParticipant?.name?.[0]?.toUpperCase() || 'U')
          )}
        </div>
        {chat.type === 'individual' && (
          <span
            className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-brown-900 shadow-sm transition-colors duration-300
            ${isOtherOnline ? 'bg-green-500' : 'bg-gray-400'}`}
          />
        )}
      </div>

      {/* Chat Info */}
      <div className="flex-1 min-w-0 ml-3">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-brown-900 dark:text-white truncate">
            {chat.type === 'group'
              ? chat.name
              : (otherParticipant?.name || 'User')
            }
          </h3>
          <span className={`text-xs flex-shrink-0 ml-2 ${chat.unreadCount > 0 ? 'text-brown-600 dark:text-brown-400 font-medium' : 'text-brown-400 dark:text-white/40'}`}>
            {timeAgo}
          </span>
        </div>
        {chat.type === 'individual' && otherParticipant?.username && (
          <p className="text-[10px] text-brown-400 dark:text-white/30 truncate -mt-0.5 leading-tight">
            @{otherParticipant.username}
          </p>
        )}

        <div className="flex items-center justify-between mt-1">
          <div className="text-sm text-brown-500 dark:text-white/50 truncate flex-1 flex items-center min-w-0">
            {isTyping ? (
              <span className="text-brown-600 dark:text-brown-400 italic animate-pulse">
                {t('messages.typing') || 'typing...'}
              </span>
            ) : chat.lastMessage ? (
              <div className="truncate flex items-center">
                {isFromMe(chat.lastMessage, currentUserId ? { id: currentUserId } as unknown as import('../../../../types').User : null) ? (
                  <span className="font-medium mr-1 flex-shrink-0">
                    {t('common.you')}:
                  </span>
                ) : chat.lastMessage.type === 'system' && !chat.lastMessage.subtype ? (
                  <span className="text-brown-400 dark:text-white/30 mr-1 italic text-[10px] flex-shrink-0">
                    {t('messages.systemShort') || 'System'}:
                  </span>
                ) : chat.lastMessage.type === 'system' ? (
                  null
                ) : (
                  <span className="font-medium mr-1 text-[11px] text-brown-500 dark:text-white/40 flex-shrink-0 truncate max-w-[80px]">
                    {(chat.lastMessage.sender?.nickname || chat.lastMessage.sender?.username || otherParticipant?.name || t('common.user') || 'User')}:
                  </span>
                )}
                <span className="truncate">{renderPreviewContent(chat.lastMessage)}</span>
              </div>
            ) : (
              <span>{t('messages.noMessages') || 'No messages yet'}</span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
            {chat.unreadCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 bg-brown-600 text-white text-xs font-medium rounded-full flex items-center justify-center">
                {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
              </span>
            )}

            {/* Menu button */}
            <button
              ref={menuBtnRef}
              onClick={(e) => {
                e.stopPropagation();
                onMenuToggle?.();
              }}
              className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-white/20 dark:hover:bg-white/10 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Icon name="chevron-down" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Dropdown menu - Portal to escape overflow clipping */}
      {showMenu && menuPos && createPortal(
        <div
          className="fixed glass-modal-modern rounded-xl shadow-lg min-w-[200px] py-2 overflow-hidden"
          style={{
            ...(menuAnchor === 'up'
              ? { bottom: window.innerHeight - menuPos.top, left: menuPos.left }
              : { top: menuPos.top, left: menuPos.left }),
            zIndex: 99999
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {getMenuActions().map((action, idx) => {
            if (action.type === 'divider') {
              return <div key={`div-${idx}`} className="my-1 border-t border-white/10 dark:border-white/5" />;
            }
            return (
              <button
                key={action.label}
                onClick={(e) => { e.stopPropagation(); action.onClick(); }}
                disabled={action.disabled}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  action.disabled
                    ? 'text-brown-400 opacity-50 cursor-not-allowed'
                    : action.variant === 'danger'
                      ? 'text-red-500 hover:bg-red-500/10'
                      : action.variant === 'primary'
                        ? 'text-blue-500 hover:bg-blue-500/10'
                        : 'text-brown-700 dark:text-white/80 hover:bg-white/10 dark:hover:bg-white/5'
                }`}
              >
                <Icon name={action.icon} className="h-4 w-4" />
                {action.label}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
});

// Helper Types for Menu
interface MenuAction {
  label: string;
  icon: IconName;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'danger' | 'primary' | 'default';
  type?: 'action' | 'divider';
}

export default ChatListItem;
