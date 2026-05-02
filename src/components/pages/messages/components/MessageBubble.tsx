import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../../contexts/LanguageContext';
import Icon from '../../../ui/Icon';
import { Message } from '../../../../types';
import InviteCard from '../../../common/InviteCard';
import VoicePlayer from './VoicePlayer';
import ExpandableText from '../../../ui/ExpandableText';
import { 
  toMessageText, 
  looksLikeKey, 
  getSenderId
} from '../utils/messageUtils';

/**
 * Detects file type from MIME type or filename extension and returns
 * a short label + color theme for the file badge.
 */
const getFileTypeBadge = (mimeType: string | undefined, fileName: string | undefined, fallbackUrl: string): { label: string; color: string } => {
  const mt = (mimeType || '').toLowerCase();
  const name = (fileName || fallbackUrl || '').toLowerCase();

  if (mt.includes('pdf') || name.endsWith('.pdf')) {
    return { label: 'PDF', color: 'bg-red-500 text-white' };
  }
  if (mt.includes('word') || mt.includes('msword') || /\.(docx?|odt|rtf)$/.test(name)) {
    return { label: 'DOC', color: 'bg-blue-600 text-white' };
  }
  if (mt.includes('sheet') || mt.includes('excel') || /\.(xlsx?|csv|ods)$/.test(name)) {
    return { label: 'XLS', color: 'bg-green-600 text-white' };
  }
  if (mt.includes('presentation') || mt.includes('powerpoint') || /\.(pptx?|odp)$/.test(name)) {
    return { label: 'PPT', color: 'bg-orange-500 text-white' };
  }
  if (mt.startsWith('text/') || /\.(txt|md)$/.test(name)) {
    return { label: 'TXT', color: 'bg-gray-500 text-white' };
  }
  if (mt.includes('zip') || mt.includes('compressed') || /\.(zip|rar|7z|tar|gz)$/.test(name)) {
    return { label: 'ZIP', color: 'bg-yellow-600 text-white' };
  }
  return { label: 'FILE', color: 'bg-brown-500 text-white' };
};

/**
 * Normalizes legacy and new invite messages into a consistent shape for rendering
 */
const normalizeInviteMessage = (message: Message) => {
  if (message.type !== 'system') return message;
  
  // If it's already a standardized invite, return as is
  if (message.subtype === 'invite' && message.meta?.kind) return message;
  
  // Legacy mapping
  if (message.subtype === 'room_invite') {
    return {
      ...message,
      subtype: 'invite',
      meta: { ...message.meta, kind: 'room' }
    };
  }
  
  if (message.subtype === 'session_invite') {
    return {
      ...message,
      subtype: 'invite',
      meta: { ...message.meta, kind: 'session' }
    };
  }
  
  return message;
};

interface MessageBubbleProps {
  message: Message;
  isOwnMessage: boolean;
  showAvatar?: boolean;
  showSenderName?: boolean;
  onRetry?: (msg: Message) => void;
  canOpenRoom?: boolean;
}

const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({ 
  message, 
  isOwnMessage, 
  showAvatar, 
  showSenderName, 
  onRetry
}) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  
  const time = useMemo(() => {
    if (!message.timestamp) return '';
    return new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [message.timestamp]);

  const senderName = useMemo(() => {
    const sender = message.sender;
    if (sender?.nickname) return sender.nickname;
    // @ts-expect-error - name might exist in legacy sender objects
    if (sender?.name) return sender.name;
    if (sender?.username) return sender.username;
    return message.senderName || 'User';
  }, [message]);

  const senderAvatar = useMemo(() => {
    return message.sender?.avatar || message.senderAvatar || '';
  }, [message]);

  // System Messages / Invites
  if (message.type === 'system') {
    const normalized = normalizeInviteMessage(message);

    // Render InviteCard if we have valid invite meta
    if (normalized.subtype === 'invite' && normalized.meta?.kind && normalized.meta?.entityId) {
      return (
        <div className="flex justify-center my-4 w-full px-4">
          <InviteCard meta={normalized.meta as unknown as import('../../../common/InviteCard').InviteMeta} />
        </div>
      );
    }

    // Fallback for broken/empty invite messages — show a minimal label instead of empty bubble
    if (normalized.subtype === 'invite' || message.subtype === 'room_invite' || message.subtype === 'session_invite') {
      const kind = (normalized.meta?.kind as string) || 'room';
      const label = t(`messages.preview.invite.${kind}`) || (kind === 'room' ? 'Room invite' : 'Session invite');
      return (
        <div className="flex justify-center my-4 w-full px-4 text-center">
          <div className="bg-brown-100/40 dark:bg-white/10 backdrop-blur-md px-4 py-1.5 rounded-full border border-brown-200/50 dark:border-white/20">
            <p className="text-[11px] text-brown-600 dark:text-white/60 font-medium">{label}</p>
          </div>
        </div>
      );
    }

    // Default System Message — skip if content is empty
    const systemText = toMessageText(message.content);
    if (!systemText) return null;

    return (
      <div className="flex justify-center my-4 w-full px-4 text-center">
        <div className="bg-brown-100/40 dark:bg-white/10 backdrop-blur-md px-4 py-1.5 rounded-full border border-brown-200/50 dark:border-white/20 max-w-[80%]">
          <p className="text-[11px] text-brown-600 dark:text-white/60 font-medium whitespace-pre-wrap">
            {looksLikeKey(systemText) ? t(systemText) : systemText}
          </p>
        </div>
      </div>
    );
  }

  const handleAvatarClick = () => {
    const senderId = getSenderId(message);
    if (senderId && senderId !== 'current-user') {
      navigate(`/profile/${senderId}`);
    }
  };

  return (
    <div className={`flex flex-col ${isOwnMessage ? 'items-end' : 'items-start'} w-full`}>
      {showSenderName && !isOwnMessage && (
        <span className="text-[10px] font-medium text-brown-500 dark:text-white/40 mb-1 ml-10">
          {senderName}
        </span>
      )}
      {showSenderName && isOwnMessage && (
        <span className="text-[10px] font-medium text-brown-500 dark:text-white/40 mb-1 mr-1">
          {t('common.you') || 'You'}
        </span>
      )}

      <div className={`flex items-end gap-2 max-w-[90%] sm:max-w-[85%] md:max-w-[min(75%,520px)] ${isOwnMessage ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* Avatar aligned to bottom of group */}
        <div
          className={`flex-shrink-0 w-8 h-8 mb-1 ${!isOwnMessage && showAvatar && 'cursor-pointer hover:opacity-80 transition-opacity'}`}
          onClick={!isOwnMessage && showAvatar ? handleAvatarClick : undefined}
        >
          {showAvatar && !isOwnMessage && (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white text-[10px] overflow-hidden shadow-sm">
              {senderAvatar ? (
                <img 
                  src={senderAvatar} 
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} 
                  alt="" 
                  className="w-full h-full object-cover" 
                />
              ) : (
                senderName[0]?.toUpperCase()
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col min-w-0 flex-none max-w-full">
          <div
            className={`px-4 py-2.5 rounded-2xl break-words whitespace-pre-wrap text-[14.5px] leading-relaxed relative group w-fit min-w-0 ${isOwnMessage
              ? 'bg-brown-600 text-white rounded-tr-none shadow-sm ml-auto'
              : 'bg-white/90 dark:bg-white/10 text-brown-900 dark:text-white rounded-tl-none border border-black/5 dark:border-white/5 mr-auto'
              }`}
            dir="auto"
          >
            {message.type === 'voice' ? (
              <VoicePlayer 
                url={message.content} 
              durationMs={message.meta?.durationMs as number | undefined} 
                isOwnMessage={isOwnMessage} 
              />
            ) : message.type === 'file' && (((message.meta?.mimeType as string) || '').startsWith('video/') || /\.(mp4|webm|mov|ogg)$/i.test(message.content)) ? (
              <div className="rounded-xl overflow-hidden my-1 bg-black/10 dark:bg-black/40">
                <video 
                  src={message.content} 
                  controls 
                  className="max-w-full max-h-[300px] w-auto h-auto"
                />
              </div>
            ) : message.type === 'file' && (((message.meta?.mimeType as string) || '').startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(message.content)) ? (
              <div className="rounded-xl overflow-hidden my-1 cursor-pointer hover:opacity-95 transition-opacity" onClick={() => window.open(message.content, '_blank')}>
                <img src={message.content} onError={(e) => { (e.currentTarget as HTMLImageElement).style.opacity = "0.5"; }} alt={t('common.attachment') || "attachment"} className="max-w-full h-auto object-cover" />
              </div>
            ) : message.type === 'file' ? (() => {
              const badge = getFileTypeBadge(
                message.meta?.mimeType as string | undefined,
                message.meta?.fileName as string | undefined,
                message.content
              );
              return (
                <div
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer hover:scale-[1.02] transition-all min-w-[220px] ${
                    isOwnMessage
                      ? 'bg-white/10 border-white/20 text-white'
                      : 'bg-brown-50 dark:bg-brown-900/40 border-brown-100 dark:border-brown-800 text-brown-900 dark:text-white'
                  }`}
                  onClick={() => window.open(message.content, '_blank')}
                >
                  <div className={`flex items-center justify-center w-11 h-11 rounded-lg text-[10px] font-bold tracking-wide shrink-0 ${badge.color}`}>
                    {badge.label}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-semibold truncate">
                      {(message.meta?.fileName as string) || message.content.split('/').pop() || t('common.document') || 'Document'}
                    </span>
                    {(message.meta?.size as number | undefined) ? (
                      <span className={`text-[10px] ${isOwnMessage ? 'text-white/60' : 'text-brown-500 dark:text-white/40'}`}>
                        {((message.meta?.size as number) / 1024 / 1024).toFixed(2)} MB
                      </span>
                    ) : null}
                  </div>
                  <Icon name="download" className="h-4 w-4 opacity-60 shrink-0" />
                </div>
              );
            })() : (
              <ExpandableText 
                text={message.content} 
                clampLines={20} 
                className={isOwnMessage ? 'text-white' : 'text-brown-900 dark:text-white'} 
              />
            )}

            <div className={`flex items-center gap-1 mt-1 text-[9px] ${isOwnMessage ? 'text-white/60 justify-end' : 'text-brown-400 dark:text-white/30'}`}>
              <span>{time}</span>
              {isOwnMessage && (
                <span className="flex">
                  {message.status === 'read' ? (
                    <span className="text-blue-300">✓✓</span>
                  ) : message.status === 'delivered' ? (
                    <span>✓✓</span>
                  ) : (
                    <span>✓</span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {message.status === 'failed' && onRetry && (
        <button
          onClick={() => onRetry(message)}
          className="mt-1 text-[10px] text-red-500 hover:text-red-600 flex items-center gap-1 px-2"
        >
          <Icon name="info" className="h-3 w-3" />
          {t('common.retry') || 'Failed. Retry?'}
        </button>
      )}
    </div>
  );
});

export default MessageBubble;
