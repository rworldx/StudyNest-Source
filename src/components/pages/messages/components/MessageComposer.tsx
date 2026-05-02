import React from 'react';
import Icon from '../../../ui/Icon';
import { Chat } from '../../../../types';
import { ChatStatus } from '../../../../types/message';
import { onEnterToSend } from '../../../../utils/keyboard';
import { AutoGrowTextarea } from '../../../ui/AutoGrowTextarea';
import { resolveOtherParticipant } from '../utils/messageUtils';
import FileUploadZone from '../../../common/FileUploadZone';
import { apiService } from '../../../../services/api';
import { dataService } from '../../../../services/dataService';
import VoiceWaveform from './VoiceWaveform';

interface MessageComposerProps {
  selectedChat: Chat;
  chatStatus: ChatStatus | null;
  userId: string | undefined;
  messageInput: string;
  handleInputChange: (value: string) => void;
  handleSendMessage: () => void;
  isRecording: boolean;
  startRecording: () => void;
  sendRecording: () => void;
  cancelRecording: () => void;
  analyserRef: React.RefObject<AnalyserNode | null>;
  elapsedMs: number;
  isLimited: boolean;
  showMediaZone: boolean;
  setShowMediaZone: (v: boolean | ((s: boolean) => boolean)) => void;
  refetch: () => void;
  refetchMessages: () => void;
  navigate: (path: string) => void;
  t: (key: string) => string;
}

function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

const MessageComposer: React.FC<MessageComposerProps> = ({
  selectedChat, chatStatus, userId,
  messageInput, handleInputChange, handleSendMessage,
  isRecording, startRecording, sendRecording, cancelRecording,
  analyserRef, elapsedMs,
  isLimited, showMediaZone, setShowMediaZone,
  refetch, refetchMessages, navigate, t,
}) => (
  <>
    {showMediaZone && (
      <div className="px-4">
        <FileUploadZone
          accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.txt"
          maxSize={25}
          onUpload={async (files) => {
            const file = files[0];
            const form = new FormData();
            form.append('file', file);
            const { url } = await apiService.uploadConversationMedia(selectedChat.id, form);
            await dataService.sendMessage(selectedChat.id, url, 'file', undefined, {
              fileName: file.name,
              mimeType: file.type,
              size: file.size,
            });
            setShowMediaZone(false);
            refetch();
            refetchMessages();
          }}
          className="mb-3"
        />
      </div>
    )}

    {!chatStatus?.canSend ? (
      <div className="glass-messages-input p-4 flex items-center justify-center bg-white/5 dark:bg-black/10 rounded-b-2xl border-t border-white/10 mt-auto">
        <div className="text-center py-4">
          <Icon name="shield" className="h-6 w-6 text-brown-400 mx-auto mb-2 opacity-80" />
          <p className="text-sm font-medium text-brown-600 dark:text-brown-300">
            {chatStatus?.reason === 'not_partners'
              ? t('dm.notPartnersBanner')
              : chatStatus?.isBlockedByMe
                ? t('dm.blockedBannerYouBlocked')
                : t('dm.blockedBannerBlockedYou')}
          </p>
          {chatStatus?.reason === 'not_partners' && (
            <button
              onClick={() => {
                const other = resolveOtherParticipant(selectedChat, userId);
                if (other?.id) navigate(`/profile/${other.id}`);
              }}
              className="mt-2 text-xs text-brown-600 dark:text-brown-400 underline hover:text-brown-800 transition-colors"
            >
              {t('profile.sendPartnerRequest')}
            </button>
          )}
        </div>
      </div>
    ) : (
      <div
        className="glass-messages-input px-3 py-2 flex items-end gap-2 mt-auto shrink-0 outline-none ring-0 focus-within:ring-0 focus-within:ring-transparent focus-within:outline-none focus-visible:outline-none focus-visible:ring-0"
        style={{ paddingBottom: 'calc(var(--kb-inset) + 12px)' }}
      >
        {isRecording ? (
          /* ── Recording UI ── */
          <>
            {/* Cancel button */}
            <button
              onClick={cancelRecording}
              className="shrink-0 p-2 sm:p-2.5 rounded-full bg-red-500/15 hover:bg-red-500/25 text-red-500 transition-all active:scale-95"
              aria-label={t('common.cancel') || "Cancel"}
            >
              <Icon name="x" className="h-5 w-5" />
            </button>

            {/* Waveform + timer */}
            <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-2xl overflow-hidden">
              {/* Pulsing red dot */}
              <div className="shrink-0 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-red-500 animate-pulse" />

              {/* Waveform — fills remaining space */}
              <VoiceWaveform analyserRef={analyserRef} isRecording={isRecording} />

              {/* Timer */}
              <span className="shrink-0 text-[10px] sm:text-xs font-mono text-brown-600 dark:text-white/60 tabular-nums">
                {formatDuration(elapsedMs)}
              </span>
            </div>

            {/* Send button */}
            <button
              onClick={sendRecording}
              className="shrink-0 p-2 sm:p-2.5 rounded-full bg-brown-600 hover:bg-brown-700 text-white shadow-lg shadow-brown-600/20 transition-all active:scale-95"
              aria-label={t('common.send') || "Send"}
            >
              <Icon name="paper-plane" className="h-5 w-5 ml-0.5" />
            </button>
          </>
        ) : (
          /* ── Normal input UI ── */
          <>
            <button onClick={() => setShowMediaZone((s) => !s)} className="shrink-0 p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" aria-label={t('common.attach') || "Attach"}>
              <Icon name="paperclip" className="h-6 w-6" />
            </button>

            <div className="flex-1 min-w-0">
              {isLimited && (
                <p className="text-[10px] text-orange-600 dark:text-orange-400 mb-1 px-1 font-medium animate-pulse">
                  {t('banner.verifyRestricted') || 'Account Limited — Verify email to type & send'}
                </p>
              )}
              <AutoGrowTextarea
                value={messageInput}
                onValueChange={handleInputChange}
                onKeyDown={(e) => onEnterToSend(e, messageInput, handleSendMessage, { blockOnSelection: false })}
                readOnly={isLimited}
                placeholder={isLimited ? (t('restriction.verifyToType') || 'Verify your email first') : (t('messages.typeMessage') || 'Type a message...')}
                className="w-full bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-2xl px-4 py-3 outline-none focus:outline-none focus:ring-0 ring-0 focus:ring-transparent focus-visible:outline-none focus-visible:ring-0 text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 caret-brown-900 dark:caret-white focus:border-white/20 transition-colors read-only:opacity-70 disabled:opacity-50 disabled:cursor-not-allowed resize-none overflow-y-auto"
                maxRows={5}
                dir="auto"
              />
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!messageInput.trim() && (
                <button
                  onClick={startRecording}
                  className="p-3 flex items-center justify-center rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label={t('messages.voiceMessage') || "Voice Message"}
                >
                  <Icon name="mic" className="h-5 w-5" />
                </button>
              )}
              <button
                onClick={handleSendMessage}
                disabled={!messageInput.trim() || isLimited}
                className={`p-3 rounded-full transition-all active:scale-95 flex items-center justify-center ${messageInput.trim() && !isLimited
                  ? 'bg-brown-600 hover:bg-brown-700 text-white shadow-lg shadow-brown-600/20'
                  : 'bg-white/10 text-brown-400 opacity-50 cursor-not-allowed'}`}
                aria-label={t('common.send') || "Send"}
              >
                <Icon name="paper-plane" className="h-5 w-5 ml-0.5" />
              </button>
            </div>
          </>
        )}
      </div>
    )}
  </>
);

export default MessageComposer;
