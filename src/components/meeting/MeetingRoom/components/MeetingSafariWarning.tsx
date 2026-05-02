import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaInfoCircle, FaTimes } from 'react-icons/fa';

interface MeetingSafariWarningProps {
  showSafariWarning: boolean;
  setShowSafariWarning: (show: boolean) => void;
  t: (key: string) => string;
}

export const MeetingSafariWarning: React.FC<MeetingSafariWarningProps> = ({
  showSafariWarning,
  setShowSafariWarning,
  t
}) => {
  return (
    <AnimatePresence>
      {showSafariWarning && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-lg"
        >
          <div className="bg-amber-500/90 rounded-2xl p-4 shadow-2xl border border-amber-400/50">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-600/50 rounded-lg">
                <FaInfoCircle className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-white mb-1">{t('meeting.safariDetected') || 'Safari Detected'}</h3>
                <p className="text-sm text-amber-100">
                  {t('meeting.safariWarning') || 'Screen sharing may not work in Safari. For the best experience, please use <strong>Chrome</strong> or <strong>Firefox</strong>.'}
                </p>
                <p className="text-xs text-amber-200 mt-2">
                  If you still want to use Safari, enable "Screen Recording" for Safari in System Settings → Privacy & Security.
                </p>
              </div>
              <button
                onClick={() => setShowSafariWarning(false)}
                className="p-1 hover:bg-amber-600/50 rounded-lg transition-colors"
              >
                <FaTimes className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
