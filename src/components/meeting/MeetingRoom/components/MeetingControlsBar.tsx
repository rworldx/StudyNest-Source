import React from 'react';
import {
  FaMicrophone, FaMicrophoneSlash,
  FaVideo, FaVideoSlash,
  FaDesktop,
  FaPhoneSlash,
  FaComments,
  FaRobot,
  FaExpand,
  FaEllipsisV,
  FaRecordVinyl
} from 'react-icons/fa';

import { UIState } from '../types';

type UserRole = 'host' | 'co-host' | 'participant' | 'viewer';

interface MeetingControlsBarProps {
  uiState: UIState;
  setUiState: React.Dispatch<React.SetStateAction<UIState>>;
  isMuted: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  toggleAudio: () => void;
  toggleVideo: () => void;
  toggleScreenShare: () => void;
  onLeaveClick: () => void;
  toggleChat: () => void;
  toggleAI: () => void;
  toggleFullscreen: () => void;
  toggleRecording: () => void;
  isRecording: boolean;
  recordingTime: number;
  formatRecordingTime: (s: number) => string;
  isUserHost: boolean;
  userRole: UserRole;
  isSafari: boolean;
  isScreenShareLoading: boolean;
  setIsScreenShareLoading: (loading: boolean) => void;
  unreadCount?: number;
  t: (key: string) => string;
}

export const MeetingControlsBar: React.FC<MeetingControlsBarProps> = ({
  uiState,
  setUiState,
  isMuted,
  isVideoOn,
  isScreenSharing,
  toggleAudio,
  toggleVideo,
  toggleScreenShare,
  onLeaveClick,
  toggleChat,
  toggleAI,
  toggleFullscreen,
  toggleRecording,
  isRecording,
  recordingTime,
  formatRecordingTime,
  userRole,
  isSafari,
  isScreenShareLoading,
  setIsScreenShareLoading,
  unreadCount = 0,
  t
}) => {
  // Role-based permissions
  const isViewer = userRole === 'viewer';
  const canRecord = userRole === 'host' || userRole === 'co-host';
  // Viewers can't use audio/video/screen share
  const canMedia = !isViewer;

  return (
    <div className="meeting-controls-pill">
      {/* Primary Controls — hidden for viewers */}
      {canMedia && (
        <>
          <button
            onClick={toggleAudio}
            className={`meeting-control-btn ${!isMuted ? 'active' : 'inactive'}`}
            title={isMuted ? t('meeting.unmute') : t('meeting.mute')}
          >
            {!isMuted ? <FaMicrophone className="w-5 h-5" /> : <FaMicrophoneSlash className="w-5 h-5" />}
          </button>

          <button
            onClick={toggleVideo}
            className={`meeting-control-btn ${isVideoOn ? 'active' : 'inactive'}`}
            title={isVideoOn ? t('meeting.turnCameraOff') : t('meeting.turnCameraOn')}
          >
            {isVideoOn ? <FaVideo className="w-5 h-5" /> : <FaVideoSlash className="w-5 h-5" />}
          </button>

          <button
            onClick={async () => {
              if (isSafari && !isScreenSharing) {
                const proceed = window.confirm(
                  'Screen sharing may not work in Safari.\n\n' +
                  'For the best experience, please use Chrome or Firefox.\n\n' +
                  'If you want to try anyway, make sure "Screen Recording" is enabled for Safari in:\n' +
                  'System Settings → Privacy & Security → Screen & System Audio Recording\n\n' +
                  'Click OK to try, or Cancel to abort.'
                );
                if (!proceed) return;
              }

              if (isScreenShareLoading) return;
              setIsScreenShareLoading(true);
              try {
                await toggleScreenShare();
              } catch (err) {
                console.error('Screen share error:', err);
              } finally {
                setTimeout(() => setIsScreenShareLoading(false), 500);
              }
            }}
            disabled={isScreenShareLoading}
            className={`meeting-control-btn ${isScreenSharing ? 'screen-sharing-active' : ''} ${isScreenShareLoading ? 'opacity-50 cursor-wait' : ''}`}
            title={isSafari ? 'Screen Share (may not work in Safari)' : (isScreenSharing ? t('meeting.stopSharing') : t('meeting.shareScreen'))}
          >
            {isScreenShareLoading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <FaDesktop className={`w-5 h-5 ${isScreenSharing ? 'text-green-400' : ''}`} />
            )}
            {isScreenSharing && !isScreenShareLoading && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse" />
            )}
          </button>

          {/* Divider */}
          <div className="meeting-controls-divider" />
        </>
      )}

      {/* Chat & AI — available to all roles */}
      <button
        onClick={toggleChat}
        className={`meeting-control-btn ${uiState.showChat ? 'active' : ''}`}
        title={t('meeting.chat')}
      >
        <FaComments className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-xs flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      <button
        onClick={toggleAI}
        className={`meeting-control-btn ${uiState.showAI ? 'active' : ''}`}
        title={t('meeting.aiAssistant')}
      >
        <FaRobot className="w-5 h-5" />
      </button>

      {/* Desktop Additional Controls */}
      <div className="hidden md:flex items-center gap-2">
        {canRecord && (
          <button
            onClick={toggleRecording}
            className={`meeting-control-btn relative ${isRecording ? 'recording-active' : ''}`}
            title={isRecording ? t('meeting.stopRecording') : t('meeting.startRecording')}
          >
            <FaRecordVinyl className={`w-5 h-5 ${isRecording ? 'text-red-500 animate-pulse' : ''}`} />
            {isRecording && (
              <span className="absolute -top-1 -right-1 min-w-[20px] px-1 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full">
                {formatRecordingTime(recordingTime)}
              </span>
            )}
          </button>
        )}

        <button
          onClick={toggleFullscreen}
          className={`meeting-control-btn ${uiState.isFullscreen ? 'active' : ''}`}
          title={t('meeting.fullscreen')}
        >
          <FaExpand className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile More Button */}
      <div className="md:hidden">
        <button
          onClick={() => setUiState(prev => ({ ...prev, showMoreMenu: !prev.showMoreMenu }))}
          className={`meeting-control-btn ${uiState.showMoreMenu ? 'active' : ''}`}
          title={t('meeting.more')}
        >
          <FaEllipsisV className="w-5 h-5" />
        </button>
      </div>

      {/* Divider */}
      <div className="meeting-controls-divider" />

      {/* Leave Button - Always Red */}
      <button
        onClick={onLeaveClick}
        className="meeting-control-btn leave"
        title={t('meeting.leave')}
      >
        <FaPhoneSlash className="w-5 h-5" />
      </button>
    </div>
  );
};
