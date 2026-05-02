import { createContext, useContext } from 'react';
import { Message } from '../types';

export interface ChatConversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
  isActive?: boolean;
  titleGenerated?: boolean;
}

export interface ChatHistoryContextType {
  conversations: ChatConversation[];
  activeConversationId: string | null;
  activeConversation: ChatConversation | null;
  createNewConversation: () => string;
  switchToConversation: (id: string) => void;
  updateConversationMessages: (id: string, messages: Message[]) => void;
  deleteConversation: (id: string) => void;
  updateConversationTitle: (id: string, title: string) => void;
  generateTitleFromFirstMessage: (firstMessage: string) => string;
  clearAllConversations: () => void;
}

export const ChatHistoryContext = createContext<ChatHistoryContextType | undefined>(undefined);

export const useChatHistory = (): ChatHistoryContextType => {
  const context = useContext(ChatHistoryContext);
  if (!context) {
    throw new Error('useChatHistory must be used within a ChatHistoryProvider');
  }
  return context;
};
