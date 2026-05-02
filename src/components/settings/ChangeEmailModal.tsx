import React from 'react';
import { ModalShell } from '../common/ModalShell';

interface ChangeEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  showEmailOTP: boolean;
  passwords: { current: string; new: string; confirm: string };
  setPasswords: React.Dispatch<React.SetStateAction<{ current: string; new: string; confirm: string }>>;
  newEmail: string;
  setNewEmail: (val: string) => void;
  emailOTP: string;
  setEmailOTP: (val: string) => void;
  handleSendEmailOTP: () => void;
  handleVerifyEmailOTP: () => void;
  t: (key: string) => string;
}

const ChangeEmailModal: React.FC<ChangeEmailModalProps> = ({
  isOpen,
  onClose,
  showEmailOTP,
  passwords,
  setPasswords,
  newEmail,
  setNewEmail,
  emailOTP,
  setEmailOTP,
  handleSendEmailOTP,
  handleVerifyEmailOTP,
  t
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('settings.changeEmail')}
      maxWidth="max-w-md"
    >
      <div className="space-y-6">
        {!showEmailOTP ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-brown-500 dark:text-brown-400 uppercase tracking-wider ml-1">
                {t('settings.currentPassword') || 'Current Password'}
              </label>
              <input 
                type="password" 
                placeholder="••••••••" 
                value={passwords.current} 
                onChange={e => setPasswords({...passwords, current: e.target.value})} 
                className="w-full p-4 bg-brown-50 dark:bg-white/5 border border-brown-100 dark:border-white/10 rounded-2xl text-brown-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
              />
            </div>
            
            <div className="space-y-1">
              <label className="text-xs font-bold text-brown-500 dark:text-brown-400 uppercase tracking-wider ml-1">
                {t('settings.newEmail') || 'New Email'}
              </label>
              <input 
                type="email" 
                placeholder="alex@example.com" 
                value={newEmail} 
                onChange={e => setNewEmail(e.target.value)} 
                className="w-full p-4 bg-brown-50 dark:bg-white/5 border border-brown-100 dark:border-white/10 rounded-2xl text-brown-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
              />
            </div>

            <button 
              onClick={handleSendEmailOTP} 
              className="w-full bg-gradient-to-r from-brown-500 to-brown-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-brown-500/20 hover:shadow-brown-500/40 transition-all active:scale-95"
            >
              {t('settings.sendVerificationCode')}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <p className="text-sm text-brown-500 dark:text-brown-400">
                {t('settings.otpSentTo') || 'We sent a 6-digit code to'} <span className="font-bold text-brown-900 dark:text-white">{newEmail}</span>
              </p>
            </div>

            <input 
              value={emailOTP} 
              onChange={e => setEmailOTP(e.target.value)} 
              className="w-full p-5 bg-brown-50 dark:bg-white/5 border-2 border-brown-200 dark:border-white/20 rounded-2xl text-center text-3xl tracking-[0.5em] font-bold font-mono text-brown-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
              placeholder="000000" 
              maxLength={6} 
            />

            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => setNewEmail('')} // Reset flow
                className="py-3 rounded-2xl border-2 border-brown-100 dark:border-white/10 text-brown-600 dark:text-white/60 font-bold hover:bg-brown-50 dark:hover:bg-white/5 transition-all"
              >
                {t('common.back') || 'Back'}
              </button>
              <button 
                onClick={handleVerifyEmailOTP} 
                className="bg-green-600 hover:bg-green-700 text-white py-3 rounded-2xl font-bold shadow-lg shadow-green-600/20 transition-all active:scale-95"
              >
                {t('settings.verifyAndUpdate')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export default ChangeEmailModal;
