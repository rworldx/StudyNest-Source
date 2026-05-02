import React from 'react';
import Icon from '../ui/Icon';
import { ModalShell } from '../common/ModalShell';

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  handleConfirmDeleteAccount: () => void;
}

const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  isOpen,
  onClose,
  handleConfirmDeleteAccount
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Account?"
      maxWidth="max-w-sm"
    >
      <div className="text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-red-600 ring-8 ring-red-50 dark:ring-red-900/10">
          <Icon name="trash" className="h-8 w-8" />
        </div>
        
        <p className="text-sm text-brown-500 dark:text-brown-400">
          This action is permanent and cannot be undone. All your data will be permanently removed.
        </p>

        <div className="flex gap-3 pt-2">
          <button 
            onClick={onClose} 
            className="flex-1 py-3 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            Cancel
          </button>
          <button 
            onClick={handleConfirmDeleteAccount} 
            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-bold shadow-lg shadow-red-600/20 transition-all active:scale-95"
          >
            Delete
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default DeleteAccountModal;
