import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import { apiService } from '../../services/api';
import { ModalShell } from './ModalShell';

interface BlockedUser {
  _id: string;
  username: string;
  nickname?: string;
  profileImage?: string;
}

interface BlockedContactsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const BlockedContactsModal: React.FC<BlockedContactsModalProps> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadBlockedUsers();
    }
  }, [isOpen]);

  const loadBlockedUsers = async () => {
    setLoading(true);
    try {
      const users = await apiService.getBlockedUsers();
      setBlockedUsers(users);
    } catch (error) {
      console.error('Failed to load blocked users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUnblock = async (userId: string) => {
    setUnblockingId(userId);
    try {
      await apiService.unblockUser(userId);
      setBlockedUsers(prev => prev.filter(u => u._id !== userId));
    } catch (error) {
      console.error('Failed to unblock user:', error);
    } finally {
      setUnblockingId(null);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('messages.blockedContacts') || 'Blocked Contacts'}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col h-full">
        {/* Summary Info */}
        <div className="mb-6 px-1">
          <p className="text-[10px] uppercase font-bold tracking-widest text-brown-500 dark:text-white/50">
            {blockedUsers.length} {blockedUsers.length === 1 ? 'user' : 'users'} blocked
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-brown-300 dark:border-white/20 border-t-brown-600 dark:border-t-white rounded-full animate-spin" />
            </div>
          ) : blockedUsers.length === 0 ? (
            <div className="text-center py-12 bg-brown-50/50 dark:bg-white/5 rounded-3xl border-2 border-dashed border-brown-100 dark:border-white/5">
              <div className="w-16 h-16 mx-auto rounded-full bg-green-100 dark:bg-green-500/20 flex items-center justify-center mb-4">
                <Icon name="check" className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-lg font-bold text-brown-900 dark:text-white mb-2">
                {t('messages.noBlockedUsers') || 'No Blocked Users'}
              </h3>
              <p className="text-sm font-medium text-brown-500 dark:text-white/50">
                {t('messages.noBlockedUsersDesc') || 'You haven\'t blocked anyone yet'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 pb-4">
              {blockedUsers.map((user) => (
                <div
                  key={user._id}
                  className="flex items-center gap-4 p-4 rounded-2xl bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10 transition-all hover:scale-[1.01]"
                >
                  {/* Avatar */}
                  <div className="w-12 h-12 rounded-full border-2 border-white dark:border-white/10 shadow-sm flex items-center justify-center overflow-hidden flex-shrink-0">
                    {user.profileImage ? (
                      <img src={user.profileImage} alt={user.nickname || user.username} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white font-bold text-lg">
                        {(user.nickname || user.username || 'U')[0]?.toUpperCase()}
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-brown-900 dark:text-white truncate">
                      {user.nickname || user.username}
                    </p>
                    <p className="text-xs font-medium text-brown-500 dark:text-white/50 truncate">
                      @{user.username}
                    </p>
                  </div>

                  {/* Unblock Button */}
                  <button
                    onClick={() => handleUnblock(user._id)}
                    disabled={unblockingId === user._id}
                    className="px-5 py-2 rounded-xl bg-brown-100 dark:bg-white/10 text-brown-700 dark:text-white text-sm font-bold hover:bg-brown-200 dark:hover:bg-white/20 transition-all disabled:opacity-50 active:scale-95 shadow-sm"
                  >
                    {unblockingId === user._id ? (
                      <div className="w-4 h-4 border-2 border-brown-400/30 border-t-brown-600 dark:border-white/30 dark:border-t-white rounded-full animate-spin" />
                    ) : (
                      t('common.unblock') || 'Unblock'
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export default BlockedContactsModal;
