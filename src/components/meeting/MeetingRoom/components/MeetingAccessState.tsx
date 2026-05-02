import React from 'react';
import { motion } from 'framer-motion';
import { FaLock, FaSpinner, FaExclamationCircle } from 'react-icons/fa';

interface MeetingAccessStateProps {
  isCheckingAccess: boolean;
  accessDenied: {
    denied: boolean;
    reason?: string;
  };
  t: (key: string) => string;
}

export const MeetingAccessState: React.FC<MeetingAccessStateProps> = ({ isCheckingAccess, accessDenied, t }) => {
  if (isCheckingAccess) {
    return (
      <div className="fixed inset-0 bg-[#0a0a0b] flex items-center justify-center z-50">
        <div className="text-center space-y-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin mx-auto" />
            <FaLock className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-purple-400 w-5 h-5" />
          </div>
          <p className="text-gray-400 text-sm animate-pulse font-medium tracking-wide">
            {t('meeting.checkingAccess')}
          </p>
        </div>
      </div>
    );
  }

  if (accessDenied.denied) {
    return (
      <div className="fixed inset-0 bg-[#0a0a0b] flex items-center justify-center p-4 z-50">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-red-500/5 border border-red-500/20 rounded-3xl p-8 text-center backdrop-blur-xl"
        >
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/20">
            <FaExclamationCircle className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-bold mb-3 text-white">
            {t('meeting.accessDenied')}
          </h2>
          <p className="text-gray-400 mb-8 leading-relaxed">
            {accessDenied.reason || t('meeting.notAllowed')}
          </p>
          <button
            onClick={() => window.history.back()}
            className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl text-white font-medium transition-all"
          >
            {t('common.goBack')}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#0a0a0b] flex items-center justify-center z-50">
      <div className="text-center space-y-4">
        <FaSpinner className="w-8 h-8 text-purple-500 animate-spin mx-auto" />
        <p className="text-gray-400 text-sm">{t('common.loading')}</p>
      </div>
    </div>
  );
};
