// src/components/meeting/MeetingRoom/components/MobileControlsModal.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { FaExpand, FaCircle, FaSignOutAlt } from 'react-icons/fa';
import { MobileControlsModalProps } from '../types';

export const MobileControlsModal: React.FC<MobileControlsModalProps> = ({
  onClose,
  isHost,
  userRole,
  isRecording,
  recordingTime,
  formatRecordingTime,
  onLeave,
  onToggleFullscreen,
  onToggleRecording,
  t
}) => {
  const canRecord = userRole === 'host' || userRole === 'co-host' || isHost;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -10 }}
        transition={{ type: 'spring', damping: 25, stiffness: 400 }}
        className="absolute bottom-24 right-4 w-64 rounded-2xl overflow-hidden border shadow-2xl"
        style={{
          background: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(40px) saturate(150%)',
          WebkitBackdropFilter: 'blur(40px) saturate(150%)',
          borderColor: 'rgba(255, 255, 255, 0.15)',
        }}
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
      >
        <div className="p-4 space-y-2">
          {/* Recording indicator */}
          {isRecording && (
            <div className="flex items-center gap-2 py-2 px-3 rounded-xl mb-2" style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
            }}>
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span className="text-red-400 font-medium text-xs">
                {t('meeting.recording')}: {formatRecordingTime ? formatRecordingTime(recordingTime || 0) : '00:00'}
              </span>
            </div>
          )}

          {canRecord && (
            <button
              onClick={() => {
                onToggleRecording();
                onClose();
              }}
              className="w-full flex items-center gap-3 py-3 px-4 rounded-xl transition-all text-left"
              style={{
                background: isRecording ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                border: isRecording ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <FaCircle className={`w-5 h-5 flex-shrink-0 ${isRecording ? 'text-red-500' : 'text-white/90'}`} />
              <span className={`text-sm font-medium ${isRecording ? 'text-red-400' : 'text-white/90'}`}>
                {isRecording ? t('meeting.stopRecording') : t('meeting.startRecording')}
              </span>
            </button>
          )}

          <button
            onClick={() => {
              onToggleFullscreen();
              onClose();
            }}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl hover:bg-white/10 transition-all text-left"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <FaExpand className="w-5 h-5 flex-shrink-0 text-white/90" />
            <span className="text-sm font-medium text-white/90">
              {t('meeting.fullscreen')}
            </span>
          </button>

          <button
            onClick={() => {
              onLeave();
              onClose();
            }}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl hover:bg-white/10 transition-all text-left"
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <FaSignOutAlt className="w-5 h-5 flex-shrink-0 text-red-400" />
            <span className="text-sm font-medium text-red-400">
              {t('meeting.leave')}
            </span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
