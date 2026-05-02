// src/components/meeting/MeetingRoom/components/ParticipantsPanel.tsx
import React, { useState, useCallback } from 'react';
import { FaTimes, FaCrown, FaGraduationCap, FaMicrophone, FaMicrophoneSlash, FaVideo, FaVideoSlash, FaVolumeUp, FaMobile, FaChevronDown, FaUserShield, FaUser, FaEye, FaDesktop } from 'react-icons/fa';
import { ParticipantsPanelProps, Participant } from '../types';
import { SidebarShell } from './SidebarShell';

const ROLE_CONFIG = {
  host: { label: 'Host', icon: FaCrown, color: 'text-yellow-400' },
  'co-host': { label: 'Co-Host', icon: FaGraduationCap, color: 'text-blue-400' },
  participant: { label: 'Participant', icon: FaUser, color: 'text-green-400' },
  viewer: { label: 'Viewer', icon: FaEye, color: 'text-gray-400' },
} as const;

const RoleDropdown: React.FC<{
  participant: Participant;
  callerRole: 'host' | 'co-host' | 'participant' | 'viewer';
  onPromote: (userId: string, role: string) => void;
  t: (key: string) => string;
}> = ({ participant, callerRole, onPromote, t }) => {
  const [isOpen, setIsOpen] = useState(false);

  const availableRoles = callerRole === 'host'
    ? (['host', 'co-host', 'participant', 'viewer'] as const)
    : (['co-host', 'participant', 'viewer'] as const);

  return (
    <div className="relative">
      <button
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        className="p-1.5 text-xs bg-white/10 hover:bg-white/20 rounded-lg text-gray-400 hover:text-white transition-colors flex items-center gap-1"
        title={t('meeting.changeRole') || 'Change role'}
      >
        <FaUserShield className="w-3 h-3" />
        <FaChevronDown className={`w-2 h-2 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 w-40 bg-[var(--meeting-panel)] border border-[var(--meeting-panel-border)] rounded-xl shadow-2xl overflow-hidden">
            {availableRoles.map((role) => {
              const cfg = ROLE_CONFIG[role];
              const isCurrentRole = participant.role === role;
              return (
                <button
                  key={role}
                  onClick={() => { onPromote(participant.id, role); setIsOpen(false); }}
                  disabled={isCurrentRole}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors ${isCurrentRole ? 'opacity-50 cursor-default bg-white/5' : 'hover:bg-white/10'}`}
                >
                  <cfg.icon className={`w-3 h-3 ${cfg.color}`} />
                  <span className="text-[var(--meeting-text)]">{cfg.label}</span>
                  {isCurrentRole && <span className="ml-auto text-[10px] opacity-50">Current</span>}
                  {role === 'host' && !isCurrentRole && (
                    <span className="ml-auto text-[10px] text-yellow-400/70">Transfer</span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export const ParticipantsPanel: React.FC<ParticipantsPanelProps> = React.memo(({
  isOpen,
  participants,
  isHost,
  currentUserId,
  currentUserRole,
  onClose,
  onMuteParticipant,
  onRemoveParticipant,
  onPromoteParticipant,
  t
}) => {
  const participantsList = Array.isArray(participants) ? participants : [];
  const callerRole = currentUserRole || (isHost ? 'host' : 'participant');
  const isCoHost = callerRole === 'co-host';

  // Group participants by role
  const hosts = participantsList.filter(p => p.role === 'host');
  const coHosts = participantsList.filter(p => p.role === 'co-host');
  const members = participantsList.filter(p => p.role === 'participant' || (!p.role && p.role !== 'viewer'));
  const viewers = participantsList.filter(p => p.role === 'viewer');

  // Screen sharing participants
  const screenSharers = participantsList.filter(p => p.isScreenSharing);

  const handleAvatarClick = useCallback((participantId: string) => {
    // Open profile in a new tab so the meeting stays open
    window.open(`/profile/${participantId}`, '_blank');
  }, []);

  const renderParticipant = (participant: Participant, isScreenShareEntry?: boolean) => {
    const isCurrentUser = participant.id === currentUserId;
    const canManage = (isHost || isCoHost) && !isCurrentUser && participant.role !== 'host';
    const canRemove = isHost && !isCurrentUser && participant.role !== 'host';
    const canRemoveByCoHost = isCoHost && !isCurrentUser && participant.role !== 'host';
    const showRemove = canRemove || canRemoveByCoHost;

    return (
      <div key={isScreenShareEntry ? `screen-${participant.id}` : participant.id} className="meeting-participant-item">
        {/* Avatar — clickable to navigate to profile */}
        <button
          onClick={() => handleAvatarClick(participant.id)}
          className="flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-400/50 rounded-full"
          title={t('meeting.viewProfile') || 'View profile'}
        >
          {participant.avatar ? (
            <img src={participant.avatar} alt={participant.name} className="avatar w-9 h-9 rounded-full object-cover hover:ring-2 hover:ring-blue-400/50 transition-all cursor-pointer" />
          ) : (
            <div className="avatar hover:ring-2 hover:ring-blue-400/50 transition-all cursor-pointer">
              {(participant.name || 'U').charAt(0).toUpperCase()}
            </div>
          )}
        </button>

        <div className="info flex-1 min-w-0">
          {isScreenShareEntry ? (
            <>
              <p className="name flex items-center gap-1.5">
                <span className="truncate">{participant.name || 'User'}</span>
              </p>
              <div className="flex items-center gap-1.5 text-xs text-green-400">
                <FaDesktop className="w-3 h-3" />
                <span>{t('meeting.screenSharing') || 'Screen Sharing'}</span>
              </div>
            </>
          ) : (
            <>
              <p className="name flex items-center gap-1.5">
                <span className="truncate">{participant.name || 'User'}</span>
                {participant.role === 'host' && <FaCrown className="w-3 h-3 text-yellow-400 flex-shrink-0" title="Host" />}
                {participant.role === 'co-host' && <FaGraduationCap className="w-3 h-3 text-blue-400 flex-shrink-0" title="Co-Host" />}
                {participant.role === 'viewer' && <FaEye className="w-3 h-3 text-gray-400 flex-shrink-0" title="Viewer" />}
                {isCurrentUser && <span className="text-xs text-blue-400 flex-shrink-0">(You)</span>}
              </p>
              {participant.username && (
                <p className="text-[11px] text-[var(--meeting-muted)] truncate">@{participant.username}</p>
              )}
              <div className="status flex items-center gap-1.5 mt-0.5">
                {participant.isMuted ? <FaMicrophoneSlash className="w-3 h-3 text-red-400" /> : <FaMicrophone className="w-3 h-3 text-green-400" />}
                {participant.hasVideo ? <FaVideo className="w-3 h-3 text-blue-400" /> : <FaVideoSlash className="w-3 h-3 text-gray-500" />}
                {participant.isScreenSharing && <FaDesktop className="w-3 h-3 text-green-400" title={t('meeting.screenSharing') || 'Screen Sharing'} />}
                {participant.isSpeaking && <FaVolumeUp className="w-3 h-3 text-green-400 animate-pulse" />}
                {participant.isMobile && <FaMobile className="w-3 h-3 text-orange-400" />}
              </div>
            </>
          )}
        </div>

        {!isScreenShareEntry && canManage && (
          <div className="flex gap-1 flex-shrink-0">
            <button
              onClick={() => onMuteParticipant?.(participant.id)}
              className="p-1.5 text-xs bg-white/10 hover:bg-white/20 rounded-lg text-gray-400 hover:text-[var(--meeting-accent)] transition-colors"
              title={t('meeting.mute')}
            >
              <FaMicrophoneSlash className="w-3 h-3" />
            </button>

            {onPromoteParticipant && (
              <RoleDropdown
                participant={participant}
                callerRole={callerRole}
                onPromote={onPromoteParticipant}
                t={t}
              />
            )}

            {showRemove && (
              <button
                onClick={() => onRemoveParticipant?.(participant.id)}
                className="p-1.5 text-xs bg-red-600/20 hover:bg-red-600/30 rounded-lg text-red-400 transition-colors"
                title={t('meeting.removeUser') || 'Remove'}
              >
                <FaTimes className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderGroup = (label: string, items: Participant[], icon: React.ReactNode) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-3">
        <div className="flex items-center gap-2 mb-1.5 px-1">
          {icon}
          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--meeting-muted)]">
            {label} ({items.length})
          </span>
        </div>
        <div className="space-y-0.5">
          {items.map(p => renderParticipant(p))}
        </div>
      </div>
    );
  };

  return (
    <SidebarShell isOpen={isOpen} onClose={onClose}>
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-[var(--meeting-panel-border)] shrink-0 bg-black/20">
              <h3 className="font-semibold text-[var(--meeting-text)]">{t('meeting.participants')} ({participantsList.length})</h3>
              <button onClick={onClose} className="p-2 text-[var(--meeting-muted)] hover:text-[var(--meeting-text)] hover:bg-[var(--meeting-surface-2)] rounded-lg transition-colors">
                <FaTimes className="w-4 h-4" />
              </button>
            </div>

            {/* Grouped Participants List */}
            <div className="flex-1 overflow-y-auto p-4">
              {/* Screen Sharing Section */}
              {screenSharers.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center gap-2 mb-1.5 px-1">
                    <FaDesktop className="w-3 h-3 text-green-400" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--meeting-muted)]">
                      {t('meeting.screenSharing') || 'Screen Sharing'} ({screenSharers.length})
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {screenSharers.map(p => renderParticipant(p, true))}
                  </div>
                </div>
              )}

              {renderGroup(t('meeting.host') || 'Host', hosts, <FaCrown className="w-3 h-3 text-yellow-400" />)}
              {renderGroup(t('meeting.coHosts') || 'Co-Hosts', coHosts, <FaGraduationCap className="w-3 h-3 text-blue-400" />)}
              {renderGroup(t('meeting.members') || 'Participants', members, <FaUser className="w-3 h-3 text-green-400" />)}
              {renderGroup(t('meeting.viewers') || 'Viewers', viewers, <FaEye className="w-3 h-3 text-gray-400" />)}
            </div>
    </SidebarShell>
  );
});
