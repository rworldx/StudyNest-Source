import { useState, useCallback } from 'react';
import { Chat } from '../../types';
import { apiService } from '../../services/api';

export const useArchivedChats = (onRefetchMain: () => void) => {
  const [activeTab, setActiveTab] = useState<'all' | 'archived'>('all');
  const [archivedChats, setArchivedChats] = useState<Chat[]>([]);
  const [loadingArchived, setLoadingArchived] = useState(false);

  const loadArchivedChats = useCallback(async () => {
    setLoadingArchived(true);
    try {
      const archived = await apiService.getArchivedConversations();
      setArchivedChats(archived as unknown as Chat[]);
    } catch (e) {
      console.error('Failed to load archived chats:', e);
      setArchivedChats([]);
    } finally {
      setLoadingArchived(false);
    }
  }, []);

  const handleUnarchiveChat = useCallback(async (chatId: string) => {
    try {
      await apiService.updateConversationSettings(chatId, { isArchived: false });
      setArchivedChats(prev => prev.filter(c => c.id !== chatId));
      onRefetchMain();
    } catch (e) {
      console.error('Failed to unarchive chat:', e);
    }
  }, [onRefetchMain]);

  return {
    activeTab,
    setActiveTab,
    archivedChats,
    loadingArchived,
    loadArchivedChats,
    handleUnarchiveChat
  };
};
