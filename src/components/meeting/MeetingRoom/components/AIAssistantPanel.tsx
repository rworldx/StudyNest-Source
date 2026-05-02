// src/components/meeting/MeetingRoom/components/AIAssistantPanel.tsx
import React from 'react';
import { FaRobot, FaTimes, FaRegTrashAlt, FaPaperclip, FaPaperPlane } from 'react-icons/fa';
import { SidebarShell } from './SidebarShell';
import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import MarkdownRenderer from '../../../ui/MarkdownRenderer';
import ExpandableText from '../../../ui/ExpandableText';
import VoiceToTextButton from '../../../ui/VoiceToTextButton';
import { AutoGrowTextarea } from '../../../ui/AutoGrowTextarea';
import { onEnterToSend } from '../../../../utils/keyboard';
import { AIAssistantPanelProps, AIMessage } from '../types';

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = React.memo(({
  isOpen,
  messages,
  messageText,
  setMessageText,
  attachedFiles,
  isLoading,
  onSendMessage,
  onFileUpload,
  onRemoveFile,
  onVoiceTranscriptChange,
  onVoiceTranscriptComplete,
  fileInputRef,
  getFileIcon,
  formatTime,
  clearHistory,
  onClose,
  t
}) => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { isLimited } = useRestrictedAction();

  return (
    <SidebarShell isOpen={isOpen} onClose={onClose}>
            {/* Sidebar Header */}
            <div className="flex items-center justify-between p-4 border-b border-[var(--meeting-panel-border)] shrink-0 bg-black/20">
              <div className="flex items-center gap-2">
                <FaRobot className="w-4 h-4 text-purple-400" />
                <h3 className="font-semibold text-[var(--meeting-text)]">{t('meeting.studyAssistant')}</h3>
              </div>
              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button 
                    onClick={clearHistory}
                    className="p-2 text-[var(--meeting-muted)] hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                    title="Clear history"
                  >
                    <FaRegTrashAlt className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={onClose} className="p-2 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-[var(--meeting-surface-2)] rounded-lg transition-colors">
                  <FaTimes className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* AI Messages */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
              {messages.length === 0 && (
                <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 rounded-xl p-4 mb-4 border border-purple-500/20 shrink-0">
                  <p className="text-purple-300 font-medium mb-3 flex items-center gap-2">
                    <FaRobot className="w-4 h-4" />
                    {t('meeting.canHelpWith')}
                  </p>
                  <ul className="space-y-1 text-xs text-gray-400">
                    <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" /> {t('meeting.takeNotesAutomatically')}</li>
                    <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-400" /> {t('meeting.answerQuestions')}</li>
                    <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-green-400" /> {t('meeting.suggestTechniques')}</li>
                    <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> {t('meeting.explainConcepts')}</li>
                    <li className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-pink-400" /> {t('meeting.analyzeFiles')}</li>
                  </ul>
                </div>
              )}

              {messages.map((message: AIMessage) => (
                <div
                  key={message.id}
                  className={`flex flex-col max-w-[90%] ${message.sender?.id === (user?.id || 'demo-user') ? 'self-end items-end' : 'self-start items-start'}`}>
                  <span className="text-xs text-[var(--meeting-muted)] mb-1 px-1">
                    {message.sender?.id === (user?.id || 'demo-user') ? 'You' : 'AI Assistant'} • {formatTime(message.timestamp)}
                  </span>
                  <div className={`p-3 rounded-2xl ${message.sender?.id === (user?.id || 'demo-user') ? 'bg-[var(--meeting-accent)] text-white rounded-tr-sm' : 'bg-[var(--meeting-surface-2)] border border-[var(--meeting-border)] text-[var(--meeting-text)] rounded-tl-sm'}`}>
                    {message.attachedFiles && message.attachedFiles.length > 0 && (
                      <div className="mb-2 space-y-1">
                        {message.attachedFiles.map((file: { name: string; url: string; }, index: number) => (
                          <div key={index} className="flex items-center gap-2 p-2 bg-black/20 rounded-lg text-xs border border-white/10">
                            {getFileIcon(file.name)}
                            <span className="truncate">{file.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="text-sm leading-relaxed prose prose-invert max-w-none whitespace-pre-wrap break-words">
                      {message.sender?.id === 'ai' ? (
                        <ExpandableText clampLines={20}>
                          <MarkdownRenderer content={message.content} />
                        </ExpandableText>
                      ) : (
                        <ExpandableText text={message.content} clampLines={20} />
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="self-start flex items-center gap-3 p-3 bg-[var(--meeting-surface-2)] border border-white/10 rounded-2xl rounded-tl-sm">
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={(el) => { if (el) el.scrollIntoView({ behavior: 'smooth' }); }} />
            </div>

            {/* AI Input */}
            <div className="shrink-0 p-4 border-t border-[var(--meeting-panel-border)] bg-black/10 backdrop-blur-sm">
              {attachedFiles.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2 max-h-24 overflow-y-auto custom-scrollbar">
                  {attachedFiles.map((file: File, index: number) => (
                    <div key={index} className="flex items-center gap-2 p-1.5 bg-[var(--meeting-surface-2)]/80 rounded-lg border border-white/10 shadow-sm animate-in fade-in slide-in-from-bottom-1">
                      {getFileIcon(file.name)}
                      <span className="text-[10px] text-gray-300 truncate max-w-[100px]">{file.name}</span>
                      <button
                        onClick={() => onRemoveFile(index)}
                        className="p-0.5 text-red-400 hover:text-red-300 transition-colors shrink-0"
                      >
                        <FaTimes className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <input
                type="file"
                accept="image/*,video/*,.pdf,.doc,.docx,.txt,.ppt,.pptx"
                onChange={onFileUpload}
                multiple
                className="hidden"
                ref={fileInputRef}
              />

              <div className="flex items-end gap-2 bg-[var(--meeting-surface)] border border-white/10 rounded-[22px] p-1.5 transition-all duration-300 focus-within:border-purple-500/50 focus-within:ring-2 focus-within:ring-purple-500/10 shadow-lg">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 p-2.5 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-white/5 rounded-full transition-all"
                  title="Attach File"
                >
                  <FaPaperclip className="w-3.5 h-3.5" />
                </button>

                <div className="flex-1 min-w-0 py-1">
                  <AutoGrowTextarea
                    value={messageText}
                    onValueChange={(val: string) => setMessageText(val)}
                    onKeyDown={(e) => onEnterToSend(e, messageText, onSendMessage, { blockOnSelection: true })}
                    disabled={isLimited}
                    placeholder={
                      isLimited
                        ? (language === 'ar'
                            ? 'الحساب محدود — فعّل بريدك الإلكتروني للكتابة والإرسال'
                            : 'Limited — verify email')
                        : (attachedFiles.length > 0 ? t('meeting.askAboutAttachedFiles') : (t('meeting.askAssistantPlaceholder') || "Ask me..."))
                    }
                    className="w-full !bg-transparent border-none outline-none focus:outline-none focus:ring-0 ring-0 focus:ring-transparent focus-visible:outline-none focus-visible:ring-0 text-[var(--meeting-text)] placeholder:text-[var(--meeting-muted)] caret-purple-400 text-sm py-1.5 min-h-[38px] max-h-32 leading-relaxed resize-none"
                    maxRows={6}
                  />
                </div>

                <div className="shrink-0 flex items-center gap-1 p-0.5">
                  <VoiceToTextButton
                    onTranscriptChange={onVoiceTranscriptChange}
                    onTranscriptComplete={onVoiceTranscriptComplete}
                    className="p-2.5 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-white/5 rounded-full transition-all [&>*]:w-3.5 [&>*]:h-3.5"
                  />

                  <button
                    onClick={onSendMessage}
                    disabled={(!messageText.trim() && attachedFiles.length === 0) || isLoading}
                    className={`w-9 h-9 flex items-center justify-center rounded-full transition-all duration-300 ${
                      (messageText.trim() || attachedFiles.length > 0) && !isLoading
                        ? 'bg-gradient-to-tr from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/20'
                        : 'bg-white/5 text-[var(--meeting-muted)] opacity-50'
                    }`}
                  >
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <FaPaperPlane className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
    </SidebarShell>
  );
});
