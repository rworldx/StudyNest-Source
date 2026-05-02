import { useCallback } from 'react';
import { apiService } from '../../services/api';
import { ChatStatus } from '../../types/message';
import { Chat } from '../../types';

interface UseModerationActionsProps {
  selectedChat: Chat | null;
  setSelectedChat: (chat: Chat | null) => void;
  requireVerified: (action: string) => boolean;
  refreshPartnerState: () => Promise<void>;
  setChatStatus: (status: ChatStatus | null) => void;
  refetchChats: () => void;
  mutateChats: (updater: (old: Chat[] | undefined) => Chat[] | undefined) => void;
  t: (key: string) => string;
}

export const useModerationActions = ({
  selectedChat,
  setSelectedChat,
  requireVerified,
  refreshPartnerState,
  setChatStatus,
  refetchChats,
  mutateChats,
  t
}: UseModerationActionsProps) => {

  const handleRemovePartner = useCallback(async (partnerId: string) => {
    if (!requireVerified('removePartner')) return;
    try {
      await apiService.removePartner(partnerId);
      await refreshPartnerState();
      
      if (selectedChat?.id && selectedChat.type === 'individual') {
        const status = await apiService.getConversationStatus(selectedChat.id);
        setChatStatus(status);
      }
      refetchChats();
    } catch (error) {
      console.error('Failed to remove partner:', error);
    }
  }, [selectedChat, requireVerified, refreshPartnerState, setChatStatus, refetchChats]);

  const handleClearChatForMe = useCallback(async (chatId: string) => {
    try {
      await apiService.updateConversationSettings(chatId, { isHidden: true });
      
      mutateChats((prev: Chat[] | undefined) => {
        if (!Array.isArray(prev)) return prev;
        return prev.filter((c: Chat) => c.id !== chatId);
      });

      if (selectedChat?.id === chatId) {
        setSelectedChat(null);
      }
    } catch (e) {
      console.error('Failed to clear chat for me:', e);
    }
  }, [selectedChat, setSelectedChat, mutateChats]);

  const handleBlockUser = useCallback(async (targetUserId: string) => {
    if (!requireVerified('blockUser')) return;
    try {
      await apiService.blockUser(targetUserId);
      await refreshPartnerState();
      setSelectedChat(null);
      refetchChats();
    } catch (error) {
      console.error('Failed to block user:', error);
    }
  }, [requireVerified, refreshPartnerState, setSelectedChat, refetchChats]);

  const handleReportUser = useCallback(async (targetUserId: string) => {
    if (!requireVerified('reportUser')) return;
    try {
      await apiService.reportUser(targetUserId, 'inappropriate_behavior', 'Reported from chat context menu');
      alert(t('messages.userReported') || 'User has been reported.');
    } catch (error) {
      console.error('Failed to report user:', error);
    }
  }, [requireVerified, t]);

  return {
    handleRemovePartner,
    handleClearChatForMe,
    handleBlockUser,
    handleReportUser
  };
};
