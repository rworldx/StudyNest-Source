// src/components/meeting/MeetingRoom/components/ChatPanel.tsx
import React, { useRef } from 'react';
import { FaTimes, FaImage, FaFileAlt, FaPlay, FaPaperclip, FaPaperPlane } from 'react-icons/fa';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import VoiceToTextButton from '../../../ui/VoiceToTextButton';
import { AutoGrowTextarea } from '../../../ui/AutoGrowTextarea';
import ExpandableText from '../../../ui/ExpandableText';
import { onEnterToSend } from '../../../../utils/keyboard';
import { ChatPanelProps } from '../types';
import { SidebarShell } from './SidebarShell';

export const ChatPanel: React.FC<ChatPanelProps> = React.memo(({
  isOpen,
  messages,
  isTyping,
  chatMessage,
  setChatMessage,
  onSendMessage,
  onSendFile,
  onVoiceTranscriptChange,
  onVoiceTranscriptComplete,
  onClose,
  formatTime,
  t
}) => {
  const { language } = useLanguage();
  const { isLimited } = useRestrictedAction();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    files.forEach(file => onSendFile(file));
    if (event.target) {
      event.target.value = '';
    }
  };

  return (
    <SidebarShell isOpen={isOpen} onClose={onClose}>
            {/* Sidebar Header */}
            <div className="flex items-center justify-between p-4 border-b border-[var(--meeting-panel-border)] shrink-0 bg-black/20">
              <h3 className="font-semibold text-[var(--meeting-text)]">{t('meeting.meetingChat')}</h3>
              <button onClick={onClose} className="p-2 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-[var(--meeting-surface-2)] rounded-lg transition-colors">
                <FaTimes className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 content-scrollbar">
              <div className="space-y-3">
                {messages.map((message) => (
                  <div key={message.id} className="meeting-chat-message">
                    <div className="sender">
                      {message.senderName || 'Anonymous'}
                      <span className="text-gray-500 ml-2 text-xs">{formatTime(new Date(message.timestamp))}</span>
                    </div>

                    {(message.type === 'file' || message.type === 'image') && message.metadata && (
                      <div className="mb-2 p-2 bg-white/10 rounded-lg border border-white/10">
                        <div className="flex items-center gap-2 text-sm">
                          {message.type === 'image' || (message.metadata.fileType?.startsWith('image/')) ? <FaImage className="text-blue-400" /> : <FaFileAlt className="text-gray-400" />}
                          <span>{message.metadata.fileName}</span>
                        </div>
                        {message.metadata.thumbnail && (
                          <img src={message.metadata.thumbnail} alt="Preview" className="mt-2 max-w-full h-auto rounded-lg" />
                        )}
                        {message.type === 'image' && message.metadata.imageUrl && !message.metadata.thumbnail && (
                          <img src={message.metadata.imageUrl} alt="Preview" className="mt-2 max-w-full h-auto rounded-lg" />
                        )}
                      </div>
                    )}

                    {message.type === 'voice' && message.metadata && (
                      <div className="mb-2 p-2 bg-white/10 rounded-lg border border-white/10">
                        <div className="flex items-center gap-2 text-sm">
                          <FaPlay className="w-3 h-3 text-green-400" />
                          <span>Voice message ({message.metadata.duration}s)</span>
                        </div>
                        {message.metadata.transcript && (
                          <p className="text-xs text-gray-400 mt-1 italic">"{message.metadata.transcript}"</p>
                        )}
                      </div>
                    )}

                    <div className="content">
                      <ExpandableText text={message.content} clampLines={20} className="text-[var(--meeting-text)]" />
                    </div>

                    {message.reactions && Object.entries(message.reactions as Record<string, string[]>).length > 0 && (
                      <div className="flex gap-1 mt-2">
                        {Object.entries(message.reactions as Record<string, string[]>).map(([emoji, userIds], index) => (
                          <span key={index} className="text-xs bg-white/10 rounded-full px-2 py-0.5">
                            {emoji} {userIds.length > 1 && userIds.length}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Typing indicators */}
                {isTyping.length > 0 && (
                  <div className="text-xs text-gray-400 italic">
                    {isTyping.join(', ')} {isTyping.length === 1 ? 'is' : 'are'} typing...
                  </div>
                )}
              </div>
            </div>

            {/* Chat Input */}
            <div className="shrink-0 p-3 sm:p-4 border-t border-[var(--meeting-panel-border)] bg-transparent">
              <div className="flex items-center gap-2 bg-[var(--meeting-controlbar)] border border-[var(--meeting-panel-border)] rounded-xl p-1 transition-shadow">
                <input
                  type="file"
                  accept="image/*,video/*,.pdf,.doc,.docx,.txt,.ppt,.pptx"
                  onChange={handleFileUpload}
                  multiple
                  className="hidden"
                  ref={fileInputRef}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2.5 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-[var(--meeting-surface-2)] transition-colors rounded-lg flex-shrink-0"
                  title="Upload file"
                >
                  <FaPaperclip className="w-4 h-4" />
                </button>

                <VoiceToTextButton
                  onTranscriptChange={onVoiceTranscriptChange}
                  onTranscriptComplete={onVoiceTranscriptComplete}
                  className="p-2.5 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-[var(--meeting-surface-2)] rounded-lg flex-shrink-0 [&>*]:w-4 [&>*]:h-4"
                />

                <AutoGrowTextarea
                  value={chatMessage}
                  onValueChange={(val: string) => setChatMessage(val)}
                  onKeyDown={(e) => onEnterToSend(e, chatMessage, onSendMessage, { blockOnSelection: false })}
                  disabled={isLimited}
                  placeholder={
                    isLimited
                      ? (language === 'ar'
                          ? 'الحساب محدود — فعّل بريدك الإلكتروني للكتابة والإرسال'
                          : 'Limited — verify your email to type and send')
                      : t('meeting.typeMessage')
                  }
                  className="w-full !bg-transparent border-none outline-none focus:outline-none focus:ring-0 ring-0 focus:ring-transparent focus-visible:outline-none focus-visible:ring-0 text-[var(--meeting-text)] placeholder:text-[var(--meeting-muted)] caret-white text-sm focus:ring-0 py-2.5 min-h-[44px] transition-opacity"
                  maxRows={4}
                  maxLines={20}
                />

                <div className="flex items-center shrink-0 pr-1 py-1">
                  <button
                    onClick={onSendMessage}
                    disabled={!chatMessage.trim() || isLimited}
                    className={`p-2.5 bg-[var(--meeting-accent)] text-white hover:opacity-90 transition-all rounded-lg disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center shadow-[0_0_15px_rgba(var(--meeting-accent-rgb),0.3)]`}
                  >
                    <FaPaperPlane className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
    </SidebarShell>
  );
});
