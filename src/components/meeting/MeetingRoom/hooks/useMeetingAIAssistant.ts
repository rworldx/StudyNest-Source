import { useState, useRef, useCallback } from 'react';
import { useAIChat } from '../../../../hooks/useAIChat';
import { AIMessage } from '../types';
import apiService from '../../../../services/api';
import { User } from '../../../../types';

interface UseMeetingAIAssistantProps {
  meetingId: string | undefined;
  sessionTitle?: string;
  user: User | null;
  requireVerified: (action: string) => boolean;
}

export const useMeetingAIAssistant = ({
  meetingId,
  sessionTitle,
  user,
  requireVerified
}: UseMeetingAIAssistantProps) => {
  const [messageText, setMessageText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    messages,
    setMessages,
    isLoading,
    sendMessage,
    clearHistory
  } = useAIChat({
    scope: 'meeting_ai',
    storageKey: `ai_meeting_${meetingId}`,
    context: { sessionTitle }
  });

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setAttachedFiles(prev => [...prev, ...files]);
  }, []);

  const removeFile = useCallback((index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleSendMessage = useCallback(async () => {
    if (isLoading) return;
    if (!requireVerified('useAIAssistant')) return;
    if (!messageText.trim() && attachedFiles.length === 0) return;

    const currentText = messageText;
    const currentFiles = [...attachedFiles];

    setMessageText('');
    setAttachedFiles([]);

    try {
      if (currentFiles.length > 0) {
        try {
          const analysis = await apiService.analyzeAIFile(currentFiles[0]);
          const analysisMessage: AIMessage = {
            id: `analysis-${Date.now()}`,
            content: `Analysis for ${analysis.filename}:\n${analysis.summary || 'No summary available.'}`,
            timestamp: new Date(),
            sender: { id: 'ai', username: 'AI Assistant', avatar: '' },
            type: 'ai',
            status: 'read'
          };
          setMessages(prev => [...prev, analysisMessage]);
        } catch (err) {
          console.error('File analysis failed:', err);
        }
      }

      if (currentText.trim()) {
        await sendMessage(currentText, user);
      }
    } catch (e) {
      console.error('AI Error:', e);
    }
  }, [isLoading, requireVerified, messageText, attachedFiles, setMessages, sendMessage, user]);

  return {
    messages: (messages || []) as AIMessage[],
    messageText,
    setMessageText,
    attachedFiles,
    isLoading,
    handleSendMessage,
    handleFileUpload,
    removeFile,
    fileInputRef,
    clearHistory
  };
};
