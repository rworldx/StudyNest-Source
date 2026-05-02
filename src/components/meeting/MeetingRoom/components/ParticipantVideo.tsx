// src/components/meeting/MeetingRoom/components/ParticipantVideo.tsx
import React, { useEffect, useRef } from 'react';
import {
  FaMicrophone,
  FaMicrophoneSlash,
  FaCrown,
  FaGraduationCap,
  FaMobile,
  FaThumbtack,
  FaDesktop,
} from 'react-icons/fa';
import { Participant } from '../types';
import { getConnectionQualityClass } from '../utils';

interface ParticipantVideoProps {
  participant: Participant;
  isSmall?: boolean;
  stream?: MediaStream | null;
  isLocal?: boolean;
  /** Called when the user clicks the pin button on this tile */
  onPin?: (userId: string) => void;
  t: (key: string) => string;
}

export const ParticipantVideo: React.FC<ParticipantVideoProps> = React.memo(
  ({ t, participant, isSmall = false, stream, isLocal = false, onPin }) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    // Attach stream to video element whenever it changes
    useEffect(() => {
      const el = videoRef.current;
      if (!el || !stream) return;
      if (el.srcObject !== stream) el.srcObject = stream;
      el.muted = isLocal;
      if (participant.hasVideo) {
        el.play().catch(() => {/* autoplay policy — browser will unblock on interaction */});
      }
    }, [stream, isLocal, participant.hasVideo]);

    // Resume playback when video is re-enabled
    useEffect(() => {
      const el = videoRef.current;
      if (el && stream && participant.hasVideo) {
        el.play().catch(() => {/* noop */});
      }
    }, [participant.hasVideo, stream]);

    const speakingRing = participant.isSpeaking
      ? 'ring-2 ring-green-500 shadow-[0_0_20px_rgba(34,197,94,0.3)]'
      : '';

    const pinnedRing = participant.isPinned && !participant.isSpeaking
      ? 'ring-2 ring-blue-400 shadow-[0_0_16px_rgba(96,165,250,0.35)]'
      : '';

    const sizeBase = isSmall ? 'w-full h-full' : 'w-full h-full min-h-32';

    return (
      <div
        className={`${sizeBase} relative rounded-3xl overflow-hidden group ${speakingRing || pinnedRing}`}
      >
        {/* ── Video stream ───────────────────────────────── */}
        {stream && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={isLocal}
            className={`w-full h-full object-cover bg-gradient-to-br from-slate-800 to-slate-900 ${
              participant.hasVideo ? 'block' : 'hidden'
            }`}
            style={{ transform: isLocal ? 'scaleX(-1)' : 'none' }}
          />
        )}

        {/* ── Avatar placeholder (video off) ─────────────── */}
        {!participant.hasVideo && (
          <div className="video-placeholder w-full h-full flex items-center justify-center">
            {participant.avatar ? (
              <img
                src={participant.avatar}
                alt={participant.name}
                className="w-20 h-20 rounded-full object-cover ring-4 ring-white/10"
              />
            ) : (
              <div className="avatar w-20 h-20">
                <span>
                  {(participant.name || participant.username || 'U').charAt(0).toUpperCase()}
                </span>
              </div>
            )}
          </div>
        )}

        {/* ── Role badges (top-left) ──────────────────────── */}
        {participant.role === 'host' && (
          <div className="host-badge bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 absolute top-3 left-3 z-10">
            <FaCrown className="w-3 h-3" />
            {!isSmall && (
              <span className="text-xs font-medium">{t('meeting.host') || 'Host'}</span>
            )}
          </div>
        )}
        {participant.role === 'co-host' && (
          <div className="host-badge bg-blue-500/20 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 absolute top-3 left-3 z-10">
            <FaGraduationCap className="w-3 h-3" />
            {!isSmall && (
              <span className="text-xs font-medium">{t('meeting.coHost') || 'Co-Host'}</span>
            )}
          </div>
        )}

        {/* ── "You" badge (top-right) ─────────────────────── */}
        {isLocal && (
          <div className="absolute top-3 right-3 bg-blue-500/80 backdrop-blur-sm px-2 py-1 rounded-full text-xs font-medium text-white z-10">
            {t('common.you') || 'You'}
          </div>
        )}

        {/* ── Pinned badge ────────────────────────────────── */}
        {participant.isPinned && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-blue-500/80 backdrop-blur-sm px-2 py-1 rounded-full flex items-center gap-1 z-10">
            <FaThumbtack className="w-2.5 h-2.5 text-white" />
            {!isSmall && (
              <span className="text-xs font-medium text-white">Pinned</span>
            )}
          </div>
        )}

        {/* ── Screen share indicator (on the person's tile in strip) */}
        {participant.isScreenSharing && !isLocal && (
          <div className="absolute bottom-8 left-3 bg-green-600/80 backdrop-blur-sm px-2 py-0.5 rounded-full flex items-center gap-1 z-10">
            <FaDesktop className="w-2.5 h-2.5 text-white" />
            {!isSmall && (
              <span className="text-xs text-white">Sharing</span>
            )}
          </div>
        )}

        {/* ── Connection quality (remote only) ────────────── */}
        {!isLocal && (
          <div
            className={`connection-indicator ${getConnectionQualityClass(
              participant.connectionQuality || 'good',
            )}`}
          >
            <div className="bar" style={{ height: '6px' }} />
            <div className="bar" style={{ height: '9px' }} />
            <div className="bar" style={{ height: '12px' }} />
          </div>
        )}

        {/* ── Pin button (hover-only, hidden in small tiles) ── */}
        {!isSmall && onPin && (
          <button
            onClick={() => onPin(participant.id)}
            title={participant.isPinned ? 'Unpin' : 'Pin'}
            className={`absolute top-3 right-3 z-20 p-1.5 rounded-full backdrop-blur-sm
              transition-all duration-150
              ${participant.isPinned
                ? 'bg-blue-500/90 text-white opacity-100'
                : 'bg-black/40 text-white/70 opacity-0 group-hover:opacity-100 hover:bg-black/60 hover:text-white'
              }
              ${isLocal ? 'top-10' : ''}`}
          >
            <FaThumbtack
              className={`w-3 h-3 transition-transform ${participant.isPinned ? 'rotate-0' : 'rotate-45'}`}
            />
          </button>
        )}

        {/* ── Name tag (always visible) + small avatar + mic status ── */}
        <div className="name-tag">
          {participant.avatar ? (
            <img
              src={participant.avatar}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-full object-cover ring-1 ring-white/20 flex-shrink-0"
            />
          ) : (
            <div
              className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-semibold text-white bg-gradient-to-br from-indigo-500 to-purple-500 ring-1 ring-white/20"
              aria-hidden="true"
            >
              {(participant.name || participant.username || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <span>
            {isLocal
              ? t('common.you') || 'You'
              : participant.name || participant.username || t('common.user') || 'User'}
          </span>
          <div className={`mic-status ${participant.isMuted ? 'muted' : 'unmuted'}`}>
            {participant.isMuted ? (
              <FaMicrophoneSlash className="w-3 h-3" />
            ) : (
              <FaMicrophone
                className={`w-3 h-3 ${participant.isSpeaking ? 'animate-pulse' : ''}`}
              />
            )}
          </div>
          {participant.isMobile && <FaMobile className="w-3 h-3 text-orange-400" />}
        </div>
      </div>
    );
  },
);

ParticipantVideo.displayName = 'ParticipantVideo';
