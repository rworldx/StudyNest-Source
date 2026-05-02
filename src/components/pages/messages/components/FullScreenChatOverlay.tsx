import React, { useState } from 'react';
import Icon from '../../../ui/Icon';
import { Chat, Message } from '../../../../types';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useLockBodyScroll } from '../../../../hooks/useLockBodyScroll';
import { resolveOtherParticipant, isFromMe } from '../utils/messageUtils';
import MessageBubble from './MessageBubble';
import { AutoGrowTextarea } from '../../../ui/AutoGrowTextarea';
import { onEnterToSend } from '../../../../utils/keyboard';
import VoiceWaveform from './VoiceWaveform';

interface FullScreenChatOverlayProps {
  chat: Chat;
  messages: Message[];
  loading: boolean;
  onBack: () => void;
  messageInput: string;
  setMessageInput: (v: string) => void;
  onSend: () => void;
  onRetryMessage?: (msg: Message) => void;
  userId?: string;
  onJoinRoom?: () => void;
  onShowMenu?: () => void;
  chatStatus?: import('../../../../types/message').ChatStatus | null;
  onSendPartnerRequest?: () => void;
  isRecording?: boolean;
  onStartRecording?: () => void;
  onSendRecording?: () => void;
  onCancelRecording?: () => void;
  analyserRef?: React.RefObject<AnalyserNode | null>;
  elapsedMs?: number;
  canOpenRoom?: boolean;
}

const FullScreenChatOverlay: React.FC<FullScreenChatOverlayProps> = ({
  chat,
  messages,
  loading,
  onBack,
  messageInput,
  setMessageInput,
  onSend,
  onRetryMessage,
  userId,
  onJoinRoom,
  onShowMenu,
  chatStatus,
  onSendPartnerRequest,
  isRecording,
  onStartRecording,
  onSendRecording,
  onCancelRecording,
  analyserRef,
  elapsedMs,
  canOpenRoom
}) => {
  const [phase, setPhase] = useState<'enter' | 'active' | 'exit'>('enter');
  const overlayEndRef = React.useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  useLockBodyScroll(true);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => setPhase('active'));
    return () => cancelAnimationFrame(id);
  }, []);

  // Auto-scroll on new messages
  React.useEffect(() => {
    setTimeout(() => {
      overlayEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, [messages.length]);

  const handleClose = () => {
    setPhase('exit');
    setTimeout(onBack, 350);
  };

  return (
    <div className="fullscreen-overlay z-[9999] md:hidden">
      <div className={`absolute inset-0 bg-black/40 ${phase === 'enter' ? 'backdrop-fade-enter' : ''} ${phase === 'active' ? 'backdrop-fade-enter-active' : ''} ${phase === 'exit' ? 'backdrop-fade-exit-active' : ''}`} onClick={handleClose} />
      <div className={`fixed inset-0 ${phase === 'enter' ? 'swipe-left-enter' : ''} ${phase === 'active' ? 'swipe-left-enter-active' : ''} ${phase === 'exit' ? 'swipe-right-exit-active' : ''}`}>
        <div className="h-full w-full shadow-2xl relative">
          <div className="absolute inset-0 rounded-none accent-bg-solid pointer-events-none" />
          <div className="relative h-full flex flex-col glass-messages-chat">
            {/* Header */}
            <div className="glass-messages-header px-4 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center min-w-0 pr-2">
                <button onClick={handleClose} className="w-10 h-10 -ml-2 mr-1 rounded-full flex items-center justify-center hover:bg-white/20 dark:hover:bg-white/10 text-brown-600 dark:text-white/70 transition-colors">
                  <Icon name="chevron-left" className="h-5 w-5" />
                </button>
                <div className="relative flex-shrink-0 mr-3 overflow-hidden shadow-sm w-10 h-10 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white font-medium">
                  {chat.type === 'group' ? (
                     chat.avatarUrl ? <img src={chat.avatarUrl} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt={chat.name} className="w-full h-full object-cover" /> : <Icon name="users" className="h-5 w-5" />
                  ) : (() => {
                     const other = resolveOtherParticipant(chat, userId);
                     return other?.avatar ? <img src={other.avatar} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt={other.name} className="w-full h-full object-cover" /> : (other?.name?.[0]?.toUpperCase() || 'U');
                  })()}
                </div>
                <div className="flex flex-col min-w-0">
                   <h2 className="font-semibold text-brown-900 dark:text-white truncate text-sm sm:text-base leading-tight">
                    {chat.type === 'group' ? chat.name : (resolveOtherParticipant(chat, userId)?.name || 'User')}
                   </h2>
                   <div className="flex flex-col">
                    <div className="text-[10px] sm:text-[11px] font-medium leading-tight">
                      {chat.type === 'individual' ? (
                        <span className="text-brown-400 dark:text-white/40 truncate">
                          @{resolveOtherParticipant(chat, userId)?.username || resolveOtherParticipant(chat, userId)?.name?.toLowerCase().replace(/\s+/g, '')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => {
                    if (!canOpenRoom || !onJoinRoom) return;
                    onJoinRoom();
                  }}
                  disabled={!canOpenRoom}
                  className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-brown-100 dark:hover:bg-brown-700 disabled:opacity-30"
                  title={canOpenRoom ? (t('messages.joinRoom') || 'Join Room') : (t('dm.notPartnersBanner') || 'Partners only')}
                >
                  <Icon name="video" className="h-5 w-5" />
                </button>
                <button
                  onClick={() => {
                    if (!onShowMenu) return;
                    onShowMenu();
                  }}
                  className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-brown-100 dark:hover:bg-brown-700 active:scale-95 transition-all"
                  title={t('messages.chatMenu') || 'Menu'}
                >
                  <Icon name="ellipsis-h" className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brown-600 dark:border-brown-400"></div>
                </div>
              ) : (
                messages.map((m: Message) => (
                  <div key={m.id}>
                    <MessageBubble message={m} isOwnMessage={isFromMe(m, userId ? { id: userId } as unknown as import('../../../../types').User : null)} onRetry={onRetryMessage} />
                  </div>
                ))
              )}
              {/* Scroll anchor */}
              <div ref={overlayEndRef} />
            </div>

            {/* Input */}
            <div
              className="glass-messages-input px-3 py-2 flex flex-col shrink-0 mt-auto"
              style={{ paddingBottom: 'calc(var(--kb-inset) + 12px)' }}
            >
              {chatStatus && !chatStatus.canSend ? (
                  <div className="p-2 text-center text-brown-500 dark:text-white/60">
                    <p className="text-sm">
                      {chatStatus.reason === 'not_partners'
                        ? t('dm.notPartnersBanner') || 'You must be study partners to send messages.'
                        : chatStatus.isBlockedByMe
                          ? t('dm.blockedBannerYouBlocked') || 'You have blocked this user.'
                          : t('dm.blockedBannerBlockedYou') || 'You cannot send messages to this user.'}
                    </p>
                    {chatStatus.reason === 'not_partners' && (
                      <button
                        onClick={onSendPartnerRequest}
                        className="underline text-xs mt-2 text-brown-600 dark:text-brown-400 font-medium hover:text-brown-800 dark:hover:text-white transition-colors"
                      >
                        {t('profile.sendPartnerRequest') || 'Send Partner Request'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="glass-messages-input px-3 py-2 flex items-end gap-2 mt-auto shrink-0 mb-2">
                    {isRecording ? (
                      <>
                        <button
                          onClick={onCancelRecording}
                          className="shrink-0 p-2 sm:p-2.5 rounded-full bg-red-500/15 hover:bg-red-500/25 text-red-500 transition-all active:scale-95"
                          aria-label={t('common.cancel') || "Cancel"}
                        >
                          <Icon name="x" className="h-5 w-5" />
                        </button>

                        <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-2xl overflow-hidden">
                          <div className="shrink-0 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-red-500 animate-pulse" />
                          {analyserRef && <VoiceWaveform analyserRef={analyserRef} isRecording={!!isRecording} />}
                          <span className="shrink-0 text-[10px] sm:text-xs font-mono text-brown-600 dark:text-white/60 tabular-nums">
                            {(() => { const s = Math.floor((elapsedMs || 0) / 1000); return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`; })()}
                          </span>
                        </div>

                        <button
                          onClick={onSendRecording}
                          className="shrink-0 p-2 sm:p-2.5 rounded-full bg-brown-600 hover:bg-brown-700 text-white shadow-lg shadow-brown-600/20 transition-all active:scale-95"
                          aria-label={t('common.send') || "Send"}
                        >
                          <Icon name="paper-plane" className="h-5 w-5 ml-0.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          disabled
                          className="shrink-0 p-2 rounded-full text-brown-600 dark:text-white/70 opacity-30 cursor-not-allowed"
                          aria-label={t('common.attach') || "Attach"}
                        >
                          <Icon name="paperclip" className="h-6 w-6" />
                        </button>

                        <div className="flex-1 min-w-0">
                          <AutoGrowTextarea
                            value={messageInput}
                            onValueChange={setMessageInput}
                            onKeyDown={(e) => onEnterToSend(e, messageInput, onSend, { blockOnSelection: false })}
                            placeholder={t('messages.typeMessage') || 'Type your message...'}
                            className="w-full bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-2xl px-4 py-3 outline-none focus:outline-none focus:ring-0 ring-0 focus:ring-transparent text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 caret-brown-900 dark:caret-white focus:border-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed resize-none overflow-y-auto"
                            maxRows={5}
                            dir="auto"
                          />
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!messageInput.trim() && (
                            <button
                              onClick={onStartRecording}
                              className="p-3 flex items-center justify-center rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-all active:scale-95"
                              aria-label={t('messages.voiceMessage') || "Voice Message"}
                            >
                              <Icon name="mic" className="h-5 w-5" />
                            </button>
                          )}

                          <button
                            onClick={onSend}
                            disabled={!messageInput.trim()}
                            className={`p-3 rounded-full transition-all active:scale-95 flex items-center justify-center ${
                              messageInput.trim()
                                ? 'bg-brown-600 hover:bg-brown-700 text-white shadow-lg shadow-brown-600/20'
                                : 'bg-white/10 text-brown-400 opacity-50 cursor-not-allowed'
                            }`}
                            aria-label={t('common.send') || "Send"}
                          >
                            <Icon name="paper-plane" className="h-5 w-5 ml-0.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FullScreenChatOverlay;
