import React from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../../ui/Icon';
import { Chat } from '../../../../types';
import { ModalShell } from '../../../common/ModalShell';
import { resolveOtherParticipant } from '../utils/messageUtils';
import GroupInfoContent from '../modals/GroupInfoContent';
import InviteToSessionModal from '../modals/InviteToSessionModal';
import CreateGroupModal from '../modals/CreateGroupModal';
import BlockedContactsModal from '../../../common/BlockedContactsModal';

interface MessagesModalsProps {
  selectedChat: Chat | null;
  userId: string | undefined;

  showCreateGroup: boolean;
  setShowCreateGroup: (v: boolean) => void;
  showGroupInfo: boolean;
  setShowGroupInfo: (v: boolean) => void;
  showInviteToSession: string | null;
  setShowInviteToSession: (v: string | null) => void;
  showBlockedContacts: boolean;
  setShowBlockedContacts: (v: boolean) => void;

  showConfirmRemovePartner: string | null;
  setShowConfirmRemovePartner: (v: string | null) => void;
  showConfirmClearChat: string | null;
  setShowConfirmClearChat: (v: string | null) => void;
  showConfirmBlock: string | null;
  setShowConfirmBlock: (v: string | null) => void;
  showReportModal: string | null;
  setShowReportModal: (v: string | null) => void;

  handleRemovePartner: (userId: string) => void;
  handleClearChatForMe: (chatId: string) => void;
  handleBlockUser: (userId: string) => void;
  handleReportUser: (userId: string) => void;
  mutateChats: (updater: (old: Chat[] | undefined) => Chat[] | undefined) => void;
  setSelectedChat: (chat: Chat | null) => void;
  refetch: () => void;
  navigate: (path: string) => void;
  t: (key: string) => string;
}

const MessagesModals: React.FC<MessagesModalsProps> = ({
  selectedChat, userId,
  showCreateGroup, setShowCreateGroup,
  showGroupInfo, setShowGroupInfo,
  showInviteToSession, setShowInviteToSession,
  showBlockedContacts, setShowBlockedContacts,
  showConfirmRemovePartner, setShowConfirmRemovePartner,
  showConfirmClearChat, setShowConfirmClearChat,
  showConfirmBlock, setShowConfirmBlock,
  showReportModal, setShowReportModal,
  handleRemovePartner, handleClearChatForMe, handleBlockUser, handleReportUser,
  mutateChats, setSelectedChat, refetch, navigate, t,
}) => (
  <>
    {showCreateGroup && (
      <CreateGroupModal
        title={t('messages.newGroup') || 'New Group'}
        onClose={() => setShowCreateGroup(false)}
        onCreated={(chat) => {
          setShowCreateGroup(false);
          if (chat) {
            mutateChats((prev) => {
              const list = Array.isArray(prev) ? prev as Chat[] : [];
              if (list.some((c: Chat) => c.id === chat.id)) return prev;
              return [chat, ...list] as Chat[];
            });
            setSelectedChat(chat);
          }
        }}
      />
    )}

    {showInviteToSession && createPortal(
      <InviteToSessionModal
        chatId={showInviteToSession}
        onClose={() => setShowInviteToSession(null)}
      />,
      document.body
    )}

    <ModalShell
      isOpen={showGroupInfo && selectedChat?.type === 'group'}
      onClose={() => setShowGroupInfo(false)}
      title={selectedChat?.name || 'Group Information'}
      maxWidth="max-w-2xl"
    >
      <GroupInfoContent
        chat={selectedChat!}
        currentUserId={userId}
        onClose={() => setShowGroupInfo(false)}
        onLeftOrDeleted={() => { setShowGroupInfo(false); setSelectedChat(null); refetch(); }}
      />
    </ModalShell>

    <ModalShell
      isOpen={showGroupInfo && selectedChat?.type === 'individual'}
      onClose={() => setShowGroupInfo(false)}
      title={resolveOtherParticipant(selectedChat, userId)?.name || 'User Info'}
      maxWidth="max-w-sm"
    >
      <div className="flex flex-col items-center">
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white text-3xl font-bold mb-4 shadow-xl overflow-hidden capitalize ring-4 ring-brown-50 dark:ring-brown-800">
          {resolveOtherParticipant(selectedChat, userId)?.avatar ? (
            <img src={resolveOtherParticipant(selectedChat, userId)?.avatar} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="" className="w-full h-full object-cover" />
          ) : (
            (resolveOtherParticipant(selectedChat, userId)?.name || '?').charAt(0)
          )}
        </div>
        <h3 className="text-xl font-bold text-brown-900 dark:text-brown-100 flex items-center gap-2">
          {resolveOtherParticipant(selectedChat, userId)?.name}
          {resolveOtherParticipant(selectedChat, userId)?.isOnline && (
            <span className="w-2.5 h-2.5 bg-green-500 rounded-full" />
          )}
        </h3>
        <p className="text-brown-500 dark:text-brown-400 text-sm mb-6">@{resolveOtherParticipant(selectedChat, userId)?.username}</p>
        <div className="w-full space-y-2">
          <button
            onClick={() => { setShowGroupInfo(false); navigate(`/profile/${resolveOtherParticipant(selectedChat, userId)?.id}`); }}
            className="w-full py-3 bg-brown-50 dark:bg-brown-800/50 hover:bg-brown-100 dark:hover:bg-brown-800 text-brown-900 dark:text-brown-100 rounded-xl font-bold transition-all flex items-center justify-center gap-2 border border-brown-100 dark:border-brown-700"
          >
            <Icon name="user" className="h-4 w-4" />
            {t('profile.viewProfile')}
          </button>
          <button
            onClick={() => setShowConfirmClearChat(selectedChat!.id)}
            className="w-full py-3 bg-white dark:bg-transparent hover:bg-red-50 dark:hover:bg-red-900/10 text-red-600 rounded-xl font-bold transition-all flex items-center justify-center gap-2 border border-red-100 dark:border-red-900/30"
          >
            <Icon name="trash" className="h-4 w-4" />
            {t('messages.clearChat')}
          </button>
          <button
            onClick={() => setShowReportModal(resolveOtherParticipant(selectedChat, userId)?.id || null)}
            className="w-full py-3 text-brown-400 dark:text-brown-500 hover:text-brown-600 dark:hover:text-brown-300 transition-colors text-sm font-medium"
          >
            {t('profile.reportUser')}
          </button>
        </div>
      </div>
    </ModalShell>

    <BlockedContactsModal isOpen={showBlockedContacts} onClose={() => setShowBlockedContacts(false)} />

    {/* Confirmation Modals */}
    <ModalShell isOpen={!!showConfirmRemovePartner} onClose={() => setShowConfirmRemovePartner(null)} title={t('messages.removePartnerConfirmTitle') || 'Remove Partner?'} maxWidth="max-w-sm">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-red-600 ring-8 ring-red-50 dark:ring-red-900/10">
          <Icon name="user-minus" className="h-8 w-8" />
        </div>
        <p className="text-sm text-brown-500 dark:text-brown-400">{t('messages.removePartnerConfirmDesc') || 'Are you sure you want to remove this partner?'}</p>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setShowConfirmRemovePartner(null)} className="flex-1 py-3 rounded-xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors">{t('common.cancel')}</button>
          <button onClick={() => handleRemovePartner(showConfirmRemovePartner!)} className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors shadow-lg shadow-red-600/20">{t('common.confirm')}</button>
        </div>
      </div>
    </ModalShell>

    <ModalShell isOpen={!!showConfirmClearChat} onClose={() => setShowConfirmClearChat(null)} title={t('messages.clearChatConfirmTitle') || 'Clear Chat?'} maxWidth="max-w-sm">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-red-600 ring-8 ring-red-50 dark:ring-red-900/10">
          <Icon name="trash" className="h-8 w-8" />
        </div>
        <p className="text-sm text-brown-500 dark:text-brown-400">Are you sure you want to delete this chat? This will hide it from your view.</p>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setShowConfirmClearChat(null)} className="flex-1 py-3 rounded-xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors">{t('common.cancel')}</button>
          <button onClick={() => handleClearChatForMe(showConfirmClearChat!)} className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors shadow-lg shadow-red-600/20">{t('common.confirm')}</button>
        </div>
      </div>
    </ModalShell>

    <ModalShell isOpen={!!showConfirmBlock} onClose={() => setShowConfirmBlock(null)} title={t('messages.blockUserConfirmTitle') || 'Block User?'} maxWidth="max-w-sm">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-red-600 ring-8 ring-red-50 dark:ring-red-900/10">
          <Icon name="no-symbol" className="h-8 w-8" />
        </div>
        <p className="text-sm text-brown-500 dark:text-brown-400">{t('messages.blockUserConfirmDesc') || 'They will not be able to message you or see your profile.'}</p>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setShowConfirmBlock(null)} className="flex-1 py-3 rounded-xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors">{t('common.cancel')}</button>
          <button onClick={() => handleBlockUser(showConfirmBlock!)} className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors shadow-lg shadow-red-600/20">{t('common.confirm')}</button>
        </div>
      </div>
    </ModalShell>

    <ModalShell isOpen={!!showReportModal} onClose={() => setShowReportModal(null)} title={t('messages.reportUserConfirmTitle') || 'Report User?'} maxWidth="max-w-sm">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mx-auto text-orange-600 ring-8 ring-orange-50 dark:ring-orange-900/10">
          <Icon name="flag" className="h-8 w-8" />
        </div>
        <p className="text-sm text-brown-500 dark:text-brown-400">{t('messages.reportUserConfirmDesc') || 'Are you sure you want to report this user for review?'}</p>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setShowReportModal(null)} className="flex-1 py-3 rounded-xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors">{t('common.cancel')}</button>
          <button onClick={() => handleReportUser(showReportModal!)} className="flex-1 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold transition-colors shadow-lg shadow-orange-600/20">{t('common.confirm')}</button>
        </div>
      </div>
    </ModalShell>
  </>
);

export default MessagesModals;
