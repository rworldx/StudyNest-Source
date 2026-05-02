import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaSignOutAlt, FaStopCircle, FaTimes } from 'react-icons/fa';

interface MeetingEndLeaveModalProps {
  showEndModal: boolean;
  setShowEndModal: (show: boolean) => void;
  isUserHost: boolean;
  handleLeave: (endMeeting?: boolean) => void;
  t: (key: string) => string;
}

export const MeetingEndLeaveModal: React.FC<MeetingEndLeaveModalProps> = ({
  showEndModal,
  setShowEndModal,
  isUserHost,
  handleLeave,
  t
}) => {
  return (
    <AnimatePresence>
      {showEndModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowEndModal(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md bg-[#1a1a1c] border border-white/10 rounded-[32px] overflow-hidden shadow-2xl"
          >
            <div className="p-8">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-red-500/10 rounded-2xl flex items-center justify-center">
                  <FaSignOutAlt className="w-6 h-6 text-red-500" />
                </div>
                <button
                  onClick={() => setShowEndModal(false)}
                  className="p-2 hover:bg-white/5 rounded-full transition-colors"
                >
                  <FaTimes className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <h2 className="text-2xl font-bold text-white mb-2">
                {t('meeting.leaveRoom') || 'Leave Room?'}
              </h2>
              <p className="text-gray-400 mb-8">
                {isUserHost 
                  ? (t('meeting.hostLeaveWarning') || 'As the host, you can either leave the room or end the meeting for everyone.')
                  : (t('meeting.leaveWarning') || 'Are you sure you want to leave this study session?')}
              </p>

              <div className="space-y-3">
                {isUserHost && (
                  <button
                    onClick={() => handleLeave(true)}
                    className="w-full py-4 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                  >
                    <FaStopCircle className="w-5 h-5" />
                    {t('meeting.endMeetingForAll') || 'End Meeting for Everyone'}
                  </button>
                )}

                <button
                  onClick={() => handleLeave(false)}
                  className={`w-full py-4 ${isUserHost ? 'bg-white/5 hover:bg-white/10' : 'bg-red-500 hover:bg-red-600'} text-white rounded-2xl font-bold transition-all active:scale-[0.98]`}
                >
                  {t('meeting.justLeave') || 'Just Leave'}
                </button>

                <button
                  onClick={() => setShowEndModal(false)}
                  className="w-full py-4 bg-transparent hover:bg-white/5 text-gray-400 rounded-2xl font-medium transition-all"
                >
                  {t('common.cancel') || 'Cancel'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
