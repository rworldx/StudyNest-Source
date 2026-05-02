import React from 'react';
import Icon from '../ui/Icon';
import { ModalShell } from '../common/ModalShell';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  passwords: { current: string; new: string; confirm: string };
  setPasswords: React.Dispatch<React.SetStateAction<{ current: string; new: string; confirm: string }>>;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  handlePasswordChange: () => void;
  t: (key: string) => string;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  passwords,
  setPasswords,
  showPassword,
  setShowPassword,
  handlePasswordChange,
  t
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('settings.changePassword')}
      maxWidth="max-w-md"
    >
      <div className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-brown-500 dark:text-brown-400 uppercase tracking-wider ml-1">
              {t('settings.currentPassword') || 'Current Password'}
            </label>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                placeholder="••••••••" 
                value={passwords.current} 
                onChange={e => setPasswords({...passwords, current: e.target.value})} 
                className="w-full p-4 bg-brown-50 dark:bg-white/5 border border-brown-100 dark:border-white/10 rounded-2xl text-brown-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
              />
              <button 
                onClick={() => setShowPassword(!showPassword)} 
                className="absolute right-4 top-1/2 -translate-y-1/2 p-2 hover:bg-brown-100 dark:hover:bg-white/10 rounded-full transition-colors"
              >
                 <Icon name={showPassword ? "eye-off" : "eye"} className="h-5 w-5 text-brown-400" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-brown-500 dark:text-brown-400 uppercase tracking-wider ml-1">
              {t('settings.newPassword') || 'New Password'}
            </label>
            <input 
              type={showPassword ? "text" : "password"} 
              placeholder="••••••••" 
              value={passwords.new} 
              onChange={e => setPasswords({...passwords, new: e.target.value})} 
              className="w-full p-4 bg-brown-50 dark:bg-white/5 border border-brown-100 dark:border-white/10 rounded-2xl text-brown-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-brown-500 dark:text-brown-400 uppercase tracking-wider ml-1">
              {t('settings.confirmNewPassword') || 'Confirm New Password'}
            </label>
            <input 
              type={showPassword ? "text" : "password"} 
              placeholder="••••••••" 
              value={passwords.confirm} 
              onChange={e => setPasswords({...passwords, confirm: e.target.value})} 
              className="w-full p-4 bg-brown-50 dark:bg-white/5 border border-brown-100 dark:border-white/10 rounded-2xl text-brown-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
            />
          </div>

          <button 
            onClick={handlePasswordChange} 
            className="w-full mt-4 bg-gradient-to-r from-brown-500 to-brown-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-brown-500/20 hover:shadow-brown-500/40 transition-all active:scale-95"
          >
            {t('settings.changePassword')}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default ChangePasswordModal;
