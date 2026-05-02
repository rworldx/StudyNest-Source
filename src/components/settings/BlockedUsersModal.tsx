import React from 'react';
import Icon from '../ui/Icon';
import { ModalShell } from '../common/ModalShell';
import { BlockedUser } from '../../types';

interface BlockedUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
  blockedUsers: BlockedUser[];
  handleUnblockUser: (userId: string) => void;
  t: (key: string) => string;
}

const BlockedUsersModal: React.FC<BlockedUsersModalProps> = ({
  isOpen,
  onClose,
  blockedUsers,
  handleUnblockUser,
  t
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('settings.blockedUsers')}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col h-full max-h-[60vh]">
        <div className="flex-1 overflow-y-auto min-h-0 space-y-3 pr-1 custom-scrollbar">
           {blockedUsers.length > 0 ? blockedUsers.map(u => (
             <div key={u.id} className="group flex items-center justify-between p-4 bg-brown-50/50 dark:bg-white/5 hover:bg-brown-100/50 dark:hover:bg-white/10 rounded-2xl transition-all border border-brown-100 dark:border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                    {u.name?.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-brown-900 dark:text-white leading-none mb-1">{u.name}</p>
                    <p className="text-[11px] text-brown-400 dark:text-white/40 font-medium">@{u.username}</p>
                  </div>
                </div>
                <button 
                  onClick={() => handleUnblockUser(u.id)} 
                  className="px-4 py-2 bg-white dark:bg-brown-800 text-brown-600 dark:text-brown-300 text-xs font-bold rounded-xl border border-brown-200 dark:border-white/10 hover:bg-brown-500 hover:text-white hover:border-brown-500 transition-all active:scale-95 shadow-sm"
                >
                  Unblock
                </button>
             </div>
           )) : (
             <div className="text-center py-12 bg-brown-50/50 dark:bg-white/5 rounded-3xl border-2 border-dashed border-brown-100 dark:border-white/5">
               <Icon name="no-symbol" className="h-10 w-10 text-brown-200 dark:text-white/10 mx-auto mb-3" />
               <p className="text-sm text-brown-400 dark:text-white/30 font-medium">No blocked users</p>
             </div>
           )}
        </div>
        
        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.done') || 'Done'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default BlockedUsersModal;
