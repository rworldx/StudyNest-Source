// src/components/meeting/MeetingRoom/components/MeetingHeader.tsx
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaGraduationCap, FaClock, FaPaperclip, FaUsers, FaInfoCircle, FaTimes } from 'react-icons/fa';
import { SessionData } from '../types';

interface MeetingHeaderProps {
  sessionData?: SessionData;
  roomTitle?: string;
  isInstant: boolean;
  meetingType: string;
  meetingId: string;
  timerState: {
    isOvertime: boolean;
    formattedRemaining: string;
  };
  getTimerBackground: () => string;
  getTimerColor: () => string;
  participantsCount: number;
  toggleParticipants: () => void;
  showSessionInfo: boolean;
  setShowSessionInfo: (show: boolean) => void;
  t: (key: string) => string;
}

export const MeetingHeader: React.FC<MeetingHeaderProps> = React.memo(({
  sessionData,
  roomTitle,
  isInstant,
  meetingType,
  meetingId,
  timerState,
  getTimerBackground,
  getTimerColor,
  participantsCount,
  toggleParticipants,
  showSessionInfo,
  setShowSessionInfo,
  t
}) => {
  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="flex-none h-14 sm:h-16 md:h-[72px] flex items-center justify-between gap-3 sm:gap-4 px-3 sm:px-5 md:px-8 border-b border-white/10 relative z-20 backdrop-blur-md bg-black/20"
    >
      {/* Left: Session Status + Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          <span className="text-[10px] sm:text-xs font-semibold text-red-400 uppercase tracking-wide whitespace-nowrap">
            {sessionData?.isActive ? t('sessions.live') || 'LIVE' : t('sessions.active') || 'ACTIVE'}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-sm sm:text-base font-semibold truncate leading-tight">
            {sessionData ? sessionData.title : roomTitle}
          </h1>
          {sessionData?.subject && (
            <div className="hidden sm:flex items-center gap-1 text-xs text-gray-400 mt-0.5">
              <FaGraduationCap className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{sessionData.subject}</span>
            </div>
          )}
        </div>
      </div>

      {/* Center: Timer (Sessions Only) or Room ID (Instant) */}
      {!isInstant && meetingType === 'session' ? (
        <div
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg flex-shrink-0 ${getTimerBackground()}`}
          style={{ color: getTimerColor() }}
        >
          <FaClock className="w-3 h-3" />
          <span className="font-mono text-xs sm:text-sm font-medium whitespace-nowrap">
            {timerState.isOvertime
              ? `-${timerState.formattedRemaining}`
              : timerState.formattedRemaining
            }
          </span>
        </div>
      ) : (
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-lg border border-white/10">
          <span className="text-[10px] text-gray-400 uppercase tracking-wider">{t('meeting.roomId') || 'ID'}</span>
          <span className="font-mono text-xs sm:text-sm font-medium select-all">{meetingId?.slice(-8)}</span>
          <button
            onClick={() => navigator.clipboard.writeText(meetingId)}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Copy ID"
          >
            <FaPaperclip className="w-3 h-3 text-blue-400" />
          </button>
        </div>
      )}

      {/* Right: Participants + Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        {/* Participants Count */}
        <button
          onClick={toggleParticipants}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 transition-all"
        >
          <FaUsers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="text-xs sm:text-sm font-medium">{participantsCount}</span>
        </button>

        {/* Session Info */}
        {!isInstant && meetingType === 'session' && sessionData && (
          <div className="relative">
            <button
              onClick={() => setShowSessionInfo(!showSessionInfo)}
              onMouseEnter={() => !window.matchMedia('(max-width: 640px)').matches && setShowSessionInfo(true)}
              onMouseLeave={() => !window.matchMedia('(max-width: 640px)').matches && setShowSessionInfo(false)}
              className="p-1.5 sm:p-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 transition-all"
            >
              <FaInfoCircle className="w-3 h-3 sm:w-4 sm:h-4" />
            </button>

            <AnimatePresence>
              {showSessionInfo && (
                <>
                  <div
                    className="fixed inset-0 z-30 sm:hidden"
                    onClick={() => setShowSessionInfo(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute top-full right-0 mt-2 w-72 sm:w-80 bg-black/70 backdrop-blur-2xl border border-white/15 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm z-40 shadow-2xl max-h-[80vh] overflow-y-auto"
                    onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FaGraduationCap className="w-4 h-4 text-blue-400 flex-shrink-0" />
                          <span className="font-semibold truncate">{sessionData.title}</span>
                        </div>
                        <button
                          onClick={() => setShowSessionInfo(false)}
                          className="sm:hidden p-1 hover:bg-[var(--meeting-surface-2)] rounded-lg transition-all flex-shrink-0"
                        >
                          <FaTimes className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-gray-300 space-y-1.5">
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400">{t('sessions.subject')}:</span>
                          <span className="text-right">{sessionData.subject}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400">{t('sessions.duration')}:</span>
                          <span className="text-right">{sessionData.duration}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400">{t('sessions.sessionType')}:</span>
                          <span className="text-right">{sessionData.type === 'public' ? t('sessions.public') :
                            sessionData.type === 'partner' ? t('sessions.partnersOnly') :
                              t('sessions.specificPeople')}</span>
                        </div>
                        {sessionData.host && (
                          <div className="flex justify-between gap-2">
                            <span className="text-gray-400">{t('meeting.host')}:</span>
                            <span className="text-right">{sessionData.host.nickname}</span>
                          </div>
                        )}
                      </div>
                      {sessionData.description && (
                        <div className="pt-2 border-t border-white/10">
                          <p className="text-gray-300 text-xs leading-relaxed">{sessionData.description}</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.header>
  );
});
