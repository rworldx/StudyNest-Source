import React from 'react';
import Icon from '../ui/Icon';
import { ModalShell } from '../common/ModalShell';

interface VerifyEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  isSendingEmail: boolean;
  showEmailOTP: boolean;
  emailOTP: string;
  setEmailOTP: (val: string) => void;
  handleSendVerifyEmailOTP: () => void;
  handleVerifyExistingEmailOTP: () => void;
  setShowEmailOTP: (val: boolean) => void;
  t: (key: string) => string;
}

const VerifyEmailModal: React.FC<VerifyEmailModalProps> = ({
  isOpen,
  onClose,
  isSendingEmail,
  showEmailOTP,
  emailOTP,
  setEmailOTP,
  handleSendVerifyEmailOTP,
  handleVerifyExistingEmailOTP,
  setShowEmailOTP,
  t
}) => {
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} title={t('settings.verifyEmail')}>
      <div className="space-y-6">
        <p className="text-sm text-brown-600 dark:text-brown-400 leading-relaxed">
          {t('settings.verifyEmailPrompt')}
        </p>

        {!showEmailOTP ? (
          <button 
            onClick={handleSendVerifyEmailOTP} 
            disabled={isSendingEmail} 
            className="w-full bg-brown-600 hover:bg-brown-700 text-white py-3.5 rounded-xl flex items-center justify-center gap-2 font-bold transition-all shadow-lg shadow-brown-600/20 disabled:opacity-50"
          >
             {isSendingEmail && <Icon name="bolt" className="w-4 h-4 animate-spin" />}
             {t('settings.sendVerificationCode')}
          </button>
        ) : (
          <div className="space-y-6 animate-enter">
            <div className="relative">
              <input 
                value={emailOTP} 
                onChange={e => setEmailOTP(e.target.value)} 
                className="w-full p-5 border-2 border-brown-100 dark:border-brown-800 rounded-2xl text-center text-3xl tracking-widest font-bold font-mono bg-brown-50/30 dark:bg-brown-900/30 focus:border-brown-400 dark:focus:border-brown-600 transition-all outline-none" 
                placeholder="• • • • • •" 
                maxLength={6} 
                autoFocus
              />
            </div>
            
            <div className="flex gap-4">
              <button 
                onClick={handleVerifyExistingEmailOTP} 
                className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3.5 rounded-xl font-bold transition-colors shadow-lg shadow-green-600/20"
              >
                {t('settings.verify')}
              </button>
              <button 
                onClick={() => { setShowEmailOTP(false); setEmailOTP(''); }} 
                className="flex-1 border-2 border-brown-200 dark:border-brown-700 text-brown-600 dark:text-brown-400 py-3.5 rounded-xl font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export default VerifyEmailModal;
