import React from 'react';
import Icon from '../ui/Icon';
import { ModalShell } from '../common/ModalShell';

interface FeedbackModalsProps {
  showOTPSuccess: boolean;
  setShowOTPSuccess: (val: boolean) => void;
  showError: string;
  setShowError: (val: string) => void;
  showPasswordChangeSuccess: boolean;
  setShowPasswordChangeSuccess: (val: boolean) => void;
}

const FeedbackModals: React.FC<FeedbackModalsProps> = ({
  showOTPSuccess,
  setShowOTPSuccess,
  showError,
  setShowError,
  showPasswordChangeSuccess,
  setShowPasswordChangeSuccess
}) => {
  return (
    <>
      <ModalShell isOpen={showOTPSuccess} onClose={() => setShowOTPSuccess(false)} title="Success">
        <div className="text-center py-4">
          <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-500/10">
            <Icon name="check" className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">Operation Successful!</h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-8 px-4">
            Everything went smoothly. Your changes have been saved.
          </p>
          <button 
            onClick={() => setShowOTPSuccess(false)} 
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-bold transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98]"
          >
            Awesome
          </button>
        </div>
      </ModalShell>

      <ModalShell isOpen={!!showError} onClose={() => setShowError('')} title="Error">
        <div className="text-center py-4">
          <div className="w-20 h-20 bg-rose-100 dark:bg-rose-900/30 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl shadow-rose-500/10">
            <Icon name="x" className="h-10 w-10 text-rose-600 dark:text-rose-400" />
          </div>
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">Something went wrong</h3>
          <p className="text-sm text-rose-600 dark:text-rose-400/80 mb-8 px-4 font-medium italic">
            "{showError}"
          </p>
          <button 
            onClick={() => setShowError('')} 
            className="w-full py-4 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-2xl font-bold transition-all shadow-lg active:scale-[0.98]"
          >
            Got it
          </button>
        </div>
      </ModalShell>

      <ModalShell isOpen={showPasswordChangeSuccess} onClose={() => setShowPasswordChangeSuccess(false)} title="Security Update">
        <div className="text-center py-4">
          <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl shadow-indigo-500/10">
            <Icon name="shield" className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2">Password Updated!</h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-8 px-4">
            Your account is now more secure. Please use your new password for future logins.
          </p>
          <button 
            onClick={() => setShowPasswordChangeSuccess(false)} 
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98]"
          >
            Got it
          </button>
        </div>
      </ModalShell>
    </>
  );
};

export default FeedbackModals;
