import React, { useEffect, useRef, useState, useCallback } from 'react';
import Icon from '../ui/Icon';
import BackButton from '../common/BackButton';
import VoiceToTextButton, { VoiceToTextButtonHandle } from '../ui/VoiceToTextButton';
import MarkdownRenderer from '../ui/MarkdownRenderer';
import ChatSidebar from '../ui/ChatSidebar';
import { Message } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useChatHistory } from '../../contexts/ChatHistoryContext';
import apiService from '../../services/api';
import { AutoGrowTextarea } from '../ui/AutoGrowTextarea';
import { useRestrictedAction } from '../../hooks/useRestrictedAction';
import ExpandableText from '../ui/ExpandableText';
import { useAIChat } from '../../hooks/useAIChat';
import { onEnterToSend } from '../../utils/keyboard';
import { normalizeAIMessage } from '../../utils/aiMessage';

const AIAssistant: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const {
    activeConversation,
    updateConversationMessages,
    createNewConversation
  } = useChatHistory();
  const { requireVerified, isLimited } = useRestrictedAction();

  const [messageText, setMessageText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const voiceRef = useRef<VoiceToTextButtonHandle | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const storageKey = `ai_page:${user?.id || 'anon'}`;

  const {
    messages,
    setMessages,
    isLoading,
    sendMessage
  } = useAIChat({
    scope: 'ai_page',
    storageKey,
    initialMessages: activeConversation?.messages || []
  });

  // Sync hook messages back to ChatHistoryContext
  useEffect(() => {
    if (activeConversation?.id && messages.length > 0) {
      updateConversationMessages(activeConversation.id, messages);
    }
  }, [messages, activeConversation?.id, updateConversationMessages]);

  const prevConvIdRef = useRef<string | null>(null);

  // Update hook when conversation SWITCHES. Never overwrite active chat during typing
  useEffect(() => {
    if (activeConversation?.id !== prevConvIdRef.current) {
      prevConvIdRef.current = activeConversation?.id || null;
      if (activeConversation?.messages) {
        setMessages(activeConversation.messages);
      }
    }
  }, [activeConversation, setMessages]);

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, isLoading, scrollToBottom]);

  // Fullscreen handling
  useEffect(() => {
    const handleFsChange = () => {
      const inFs = !!(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement);
      setIsFullscreen(inFs);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const enterFullscreen = async () => {
    try {
      const el = (containerRef.current || document.documentElement) as HTMLElement & { requestFullscreen?: () => Promise<void>; webkitRequestFullscreen?: () => void };
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch { /* fullscreen not available */ }
  };

  const exitFullscreen = async () => {
    try {
      const doc = document as Document & { webkitExitFullscreen?: () => void };
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    } catch { /* fullscreen not available */ }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setAttachedFiles(prev => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return <Icon name="image" className="h-4 w-4" />;
    if (file.type.startsWith('video/')) return <Icon name="video" className="h-4 w-4" />;
    return <Icon name="file-text" className="h-4 w-4" />;
  };

  const handleVoiceTranscriptChange = (transcript: string) => {
    setMessageText(transcript);
  };

  const handleVoiceTranscriptComplete = (transcript: string) => {
    if (transcript.trim()) {
      setMessageText(transcript.trim());
    }
  };

  const normalizedMessages = React.useMemo(
    () => {
      const normalized = messages.map(m => normalizeAIMessage(m as unknown as Record<string, unknown>));
      return normalized;
    },
    [messages]
  );

  const handleSendMessage = async () => {
    if (isLoading) return;
    if (!requireVerified('useAI')) return;
    if (!messageText.trim() && attachedFiles.length === 0) return;

    voiceRef.current?.stopListening();

    const currentText = messageText;
    const currentFiles = [...attachedFiles];

    setMessageText('');
    setAttachedFiles([]);

    // ✅ Atomic history creation on first send
    let targetConvId = activeConversation?.id;
    if (!targetConvId) {
      targetConvId = createNewConversation();
      // Wait for state to catch up for context-dependent hooks
      await new Promise(resolve => requestAnimationFrame(resolve));
    }

    try {
      if (currentFiles.length > 0) {
        try {
          const analysis = await apiService.analyzeAIFile(currentFiles[0]);
          const analysisMessage: Message = {
            id: `analysis-${Date.now()}`,
            content: `Analysis for ${analysis.filename}:\n${analysis.summary || 'No summary available.'}`,
            timestamp: new Date(),
            sender: { id: 'ai', username: 'AI Assistant', avatar: '' },
            type: 'ai',
            status: 'read'
          };
          setMessages(prev => [...prev, analysisMessage]);
        } catch (fileErr) { console.warn('File analysis failed:', fileErr); }
      }

      if (currentText.trim()) {
        await sendMessage(currentText, user);
      }
    } catch (outerErr: unknown) {
      console.error('AI Outer error:', outerErr);
    }
  };

  const formatTime = (date: Date | string | number) => {
    const dateObj = typeof date === 'number' ? new Date(date) : (typeof date === 'string' ? new Date(date) : date);
    if (!dateObj || isNaN(dateObj.getTime())) return '';
    return dateObj.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <div ref={containerRef} className="ai-assistant ai-page-layout">
      <div className="ai-history-panel hidden lg:flex">
        <ChatSidebar isOpen={true} onClose={() => { }} embedded />
      </div>

      <ChatSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="ai-chat-window">
        <div className="ai-chat-header">
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors"
                title="Chat History"
              >
                <Icon name="bars" className="h-5 w-5" />
              </button>
              <div className="hidden lg:block">
                <BackButton className="p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors" />
              </div>

              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg">
                <Icon name="brain" className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-brown-900 dark:text-white">
                  {t('ai.aiStudyAssistantTitle')}
                </h2>
                <p className="text-xs text-brown-500 dark:text-white/50">{t('ai.poweredByGemini')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={isFullscreen ? exitFullscreen : enterFullscreen}
                className="hidden lg:flex p-2 rounded-full hover:bg-white/10 dark:hover:bg-white/5 text-brown-600 dark:text-white/70 transition-colors"
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                <Icon name="desktop" className="h-5 w-5" />
              </button>
              <button
                onClick={() => {
                  if (messages.length > 0) {
                    createNewConversation();
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-brown-600 hover:bg-brown-700 text-white rounded-xl text-sm transition-colors"
                title="New chat"
              >
                <Icon name="plus" className="h-4 w-4" />
                <span className="hidden sm:inline">{t('ai.new')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="ai-messages-container pb-40 sm:pb-48" dir="ltr">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center max-w-md px-8">
                <div className="relative mb-8">
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 to-blue-500/20 blur-3xl rounded-full"></div>
                  <Icon name="sparkles" className="relative h-20 w-20 mx-auto text-purple-500 dark:text-purple-400" />
                </div>
                <h3 className="text-xl font-semibold text-brown-800 dark:text-white mb-2">
                  {t('ai.startNewConversation')}
                </h3>
                <p className="text-brown-500 dark:text-white/50 mb-6">
                  {t('ai.askMeAnything')}
                </p>
                <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                  {[ t('ai.helpWithMath'), t('ai.studyTechniques'), t('ai.explainAlgorithms') ].map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => setMessageText(suggestion)}
                      className="px-4 py-2 bg-white/10 dark:bg-white/5 border border-white/10 text-brown-700 dark:text-white/70 rounded-full text-sm hover:bg-white/20 dark:hover:bg-white/10 transition-all"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
          normalizedMessages.map((msg) => {
              const isUser = msg.role !== 'assistant';
              return (
                <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div className={`flex items-start max-w-3xl ${isUser ? 'gap-3 flex-row-reverse' : 'gap-3'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden ${isUser ? 'bg-gradient-to-br from-brown-500 to-brown-700' : 'bg-gradient-to-br from-purple-500 to-blue-600'
                      }`}>
                      {isUser ? (
                        user?.avatar ? ( <img src={user.avatar} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="Me" className="w-full h-full object-cover" /> ) : ( <Icon name="user" className="h-4 w-4 text-white" /> )
                      ) : ( <Icon name="sparkles" className="h-4 w-4 text-white" /> )}
                    </div>
                    <div className={`ai-message-bubble ${isUser ? 'user' : 'assistant'}`}>
                      {isUser ? (
                        <ExpandableText clampLines={10}>
                          <p className="text-sm leading-relaxed">{msg.content}</p>
                        </ExpandableText>
                      ) : (
                        <>
                          <ExpandableText clampLines={20}>
                            {(msg.content && msg.content.trim()) ? (
                              <MarkdownRenderer
                                content={msg.content}
                                className="text-sm leading-relaxed"
                              />
                            ) : (
                              <span className="italic opacity-50">Thinking...</span>
                            )}
                          </ExpandableText>
                          {msg.imageUrl && (
                            <div className="mt-4 relative group">
                              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white/10 to-white/5 dark:from-white/5 dark:to-white/[0.02] p-2 border border-white/20 dark:border-white/10 shadow-xl">
                                <img src={msg.imageUrl} alt="AI Generated" className="w-full rounded-xl shadow-inner" style={{ maxHeight: '450px', objectFit: 'contain' }} />
                                <div className="absolute inset-2 rounded-xl bg-black/0 group-hover:bg-black/20 transition-all duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100">
                                  <a href={msg.imageUrl} download="studynest-ai-image.png" className="px-4 py-2 bg-white/90 dark:bg-black/70 backdrop-blur-sm rounded-full text-sm font-medium text-brown-700 dark:text-white shadow-lg hover:scale-105 transition-transform flex items-center gap-2" >
                                    <Icon name="download" className="h-4 w-4" /> Download
                                  </a>
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <p className="text-xs opacity-60"> {formatTime(msg.timestamp)} </p>
                        {msg.isDemo && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 rounded font-medium border border-purple-500/20"> Demo </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {isLoading && (
            <div className="flex justify-start">
              <div className="ai-message-bubble assistant">
                <div className="ai-thinking-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} className="h-12 w-full shrink-0" />
        </div>

        <div className="ai-input-container px-4 pb-8 sm:pb-10">
          <div className="relative max-w-2xl mx-auto w-full">
            {attachedFiles.length > 0 && (
              <div className="absolute -top-16 left-0 right-0 flex flex-wrap gap-2 px-2 pb-2">
                {attachedFiles.map((file, index) => (
                  <div key={index} className="flex items-center gap-2 p-2 bg-white/10 dark:bg-black/20 backdrop-blur-xl rounded-xl border border-white/20 shadow-lg animate-in fade-in slide-in-from-bottom-2">
                    {getFileIcon(file)}
                    <span className="text-xs text-brown-900 dark:text-white truncate max-w-[120px]"> {file.name} </span>
                    <button onClick={() => removeFile(index)} className="p-0.5 text-brown-400 hover:text-red-500 transition-colors" >
                      <Icon name="x" className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input type="file" accept="image/*,video/*,.pdf,.doc,.docx,.txt,.ppt,.pptx" onChange={handleFileUpload} multiple className="hidden" id="file-upload" ref={fileInputRef} />
            
            <div className="flex items-end gap-2 bg-white/80 dark:bg-brown-800/80 backdrop-blur-2xl border border-white/20 dark:border-white/10 rounded-[32px] p-2 shadow-[0_8px_32px_rgba(0,0,0,0.12)] transition-all duration-500 focus-within:ring-4 focus-within:ring-purple-500/20 focus-within:border-purple-500/40">
              <label htmlFor="file-upload" className="shrink-0 p-3 rounded-full hover:bg-black/5 dark:hover:bg-white/5 text-brown-500 dark:text-white/50 hover:text-purple-600 dark:hover:text-purple-400 transition-all cursor-pointer" title={t('ai.uploadFiles')} >
                <Icon name="paperclip" className="h-5 w-5" />
              </label>
              
              <div className="flex-1 min-w-0 py-1.5">
                {isLimited && (
                  <p className="text-[10px] text-orange-600 dark:text-orange-400 mb-0.5 px-3 font-medium animate-pulse">
                    {t('banner.verifyRestricted') || 'Account Limited — Verify email to type & ask'}
                  </p>
                )}
                <AutoGrowTextarea
                  value={messageText}
                  onValueChange={(val) => { if (!isLimited) setMessageText(val); }}
                  onKeyDown={(e) => onEnterToSend(e, messageText, handleSendMessage, { blockOnSelection: true })}
                  readOnly={isLimited}
                  placeholder={isLimited ? (t('restriction.verifyToType') || 'Verify your email first') : (t('ai.askAnything') || 'Ask me anything about your studies...')}
                  className="w-full bg-transparent border-0 outline-none text-left px-3 py-1 focus:outline-none focus:ring-0 ring-0 text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 caret-purple-600 dark:caret-white text-sm sm:text-base leading-relaxed resize-none min-h-[44px] max-h-[200px]"
                  maxRows={8}
                  dir="auto"
                />
              </div>

              <div className="shrink-0 flex items-center gap-0.5 sm:gap-1 p-1">
                <VoiceToTextButton 
                  ref={voiceRef} 
                  onTranscriptChange={handleVoiceTranscriptChange} 
                  onTranscriptComplete={handleVoiceTranscriptComplete} 
                  disabled={isLoading}
                  className="p-2 sm:p-3 hover:bg-brown-50 dark:hover:bg-white/5 rounded-full transition-all [&>svg]:h-5 [&>svg]:w-5"
                />
                
                <button
                  onClick={handleSendMessage}
                  disabled={(!messageText.trim() && attachedFiles.length === 0) || isLoading || isLimited}
                  className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-full transition-all duration-300 active:scale-95 ${
                    (messageText.trim() || attachedFiles.length > 0) && !isLoading && !isLimited
                      ? 'bg-gradient-to-tr from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/30 ring-2 ring-purple-500/20' 
                      : 'bg-brown-100 dark:bg-white/5 text-brown-400 dark:text-white/20'
                  }`}
                >
                  {isLoading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Icon name="paper-plane" className={`h-4 w-4 sm:h-5 sm:w-5 ${messageText.trim() ? 'translate-x-0.5' : ''}`} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;