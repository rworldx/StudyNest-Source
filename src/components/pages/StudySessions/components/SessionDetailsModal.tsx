import React, { useState } from 'react';
import Icon from '../../../ui/Icon';
import { StudySession, SessionParticipant } from '../../../../types';
import { ModalShell } from '../../../common/ModalShell';
import UniversalShareModal from '../../../common/UniversalShareModal';
import { getSessionStatusUI, formatDuration, safeParseStartAt, canHostEarlyJoin } from '../../../../utils/sessionUtils';

interface SessionDetailsModalProps {
  session: StudySession;
  onClose: () => void;
  onJoin: () => void;
  onEnterRoom: (id: string) => void;
  onUnregister?: (id: string) => void;
  onCancel?: (id: string) => void;
  currentUserId?: string;
  t: (key: string) => string;
}

export const SessionDetailsModal: React.FC<SessionDetailsModalProps> = ({
  session,
  onClose,
  onJoin,
  onEnterRoom,
  onUnregister,
  onCancel,
  currentUserId,
  t
}) => {
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const participants = Array.isArray(session.participants) ? session.participants : [];
  const activeParticipants = participants.filter((p: SessionParticipant) => !p?.leftAt);
  const participantCount = activeParticipants.length;
  const max = session.maxParticipants || 50;
  const isLimitReached = participantCount >= max;

  const isParticipant = participants.some((p: SessionParticipant) => {
    const userObj = p?.user;
    const uid = (typeof userObj === 'object' && userObj !== null) ? ((userObj as { id?: string; _id?: string }).id || (userObj as { id?: string; _id?: string })._id) : userObj;
    return String(uid) === String(currentUserId) && !p?.leftAt;
  });

  const { status: uiStatus } = getSessionStatusUI(session);
  const startAt = safeParseStartAt(session);
  const host = session.host;
  const hostId = host?.id;
  const isOwner = hostId && String(hostId) === String(currentUserId);
  const isCancelled = uiStatus === 'cancelled';

  const endAt = startAt && session.durationMinutes
    ? new Date(startAt.getTime() + (session.durationMinutes) * 60000)
    : null;

  const statusConfig = {
    active: { bg: 'bg-red-500/10', text: 'text-red-500', icon: 'bolt' as const, label: t('sessions.status.active') },
    upcoming: { bg: 'bg-emerald-500/10', text: 'text-emerald-500', icon: 'clock' as const, label: t('sessions.status.upcoming') },
    past: { bg: 'bg-gray-500/10', text: 'text-gray-500', icon: 'check' as const, label: t('sessions.status.past') },
    cancelled: { bg: 'bg-orange-500/10', text: 'text-orange-500', icon: 'x' as const, label: t('sessions.status.cancelled') || 'Cancelled' }
  };
  const sc = statusConfig[uiStatus as keyof typeof statusConfig] || statusConfig.past;

  const visibilityIcons = { public: 'globe', partners: 'users', specific: 'lock' } as const;
  const visIcon = visibilityIcons[session.type as keyof typeof visibilityIcons] || 'globe';
  const visibilityLabels = {
    public: t('sessions.visibility.public') || 'Public',
    partners: t('sessions.visibility.partners') || 'Partners Only',
    specific: t('sessions.visibility.specific') || 'Specific People'
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={session.title}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col">
        {/* Banner */}
        <div className={`-mt-6 -mx-6 h-28 flex items-center justify-center relative overflow-hidden ${sc.bg} ${sc.text}`}>
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute -top-10 -left-10 w-40 h-40 rounded-full bg-current blur-3xl animate-pulse" />
            <div className="absolute -bottom-10 -right-10 w-40 h-40 rounded-full bg-current blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
          </div>
          <Icon name={sc.icon} className="h-14 w-14 text-current opacity-40" />
          {/* Share button in banner */}
          <button
            onClick={(e) => { e.stopPropagation(); setIsShareModalOpen(true); }}
            className="absolute top-4 right-4 p-2.5 rounded-xl bg-white/20 dark:bg-black/20 backdrop-blur-sm hover:bg-white/30 dark:hover:bg-black/30 transition-colors"
            title={t('share.title') || 'Share'}
          >
            <Icon name="share" className="h-4 w-4 text-current" />
          </button>
        </div>

        <div className="pt-6 pb-4 space-y-5">
          {/* Badges row */}
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-brown-100 dark:bg-white/10 text-brown-600 dark:text-brown-400 border border-brown-200 dark:border-white/10">
              {(() => {
                const trans = t(`subjects.${session.subject}`);
                return trans === `subjects.${session.subject}` ? session.subject : trans;
              })()}
            </span>
            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest border ${sc.bg} ${sc.text}`}>
              {sc.label}
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-brown-100 dark:bg-white/10 text-brown-600 dark:text-brown-400 border border-brown-200 dark:border-white/10">
              <Icon name={visIcon} className="h-3 w-3" />
              {visibilityLabels[session.type as keyof typeof visibilityLabels] || session.type}
            </span>
          </div>

          {/* Description */}
          <p className="text-brown-600 dark:text-brown-300/80 text-center leading-relaxed font-medium text-sm">
            {session.description || t('sessions.noDescription') || 'No description provided.'}
          </p>

          {/* Visibility Rules */}
          {session.type !== 'public' && (
            <div className="bg-white/40 dark:bg-white/5 p-3 rounded-2xl border border-white/20 dark:border-white/10 text-center">
              <p className="text-xs text-brown-500 dark:text-brown-400">
                {session.type === 'partners' && (t('sessions.visibilityNote.partners') || 'Only your study partners can see and join this session.')}
                {session.type === 'specific' && (t('sessions.visibilityNote.specific') || 'Only specifically invited people can see and join this session.')}
              </p>
            </div>
          )}

          {/* Info Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white/50 dark:bg-white/5 p-3 rounded-2xl border border-white/20 dark:border-white/10 flex flex-col items-center text-center">
              <Icon name="calendar" className="h-4 w-4 text-brown-400 mb-1" />
              <span className="font-black text-brown-900 dark:text-white text-sm">
                {startAt ? startAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '---'}
              </span>
              <span className="text-[10px] opacity-60 font-medium">
                {startAt ? startAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true }) : '---'}
              </span>
            </div>
            <div className="bg-white/50 dark:bg-white/5 p-3 rounded-2xl border border-white/20 dark:border-white/10 flex flex-col items-center text-center">
              <Icon name="clock" className="h-4 w-4 text-brown-400 mb-1" />
              <span className="font-black text-brown-900 dark:text-white text-sm">
                {formatDuration(session.durationMinutes || 60)}
              </span>
              <span className="text-[10px] opacity-60 font-medium">{t('sessions.duration')}</span>
            </div>
            <div className="bg-white/50 dark:bg-white/5 p-3 rounded-2xl border border-white/20 dark:border-white/10 flex flex-col items-center text-center">
              <Icon name="clock" className="h-4 w-4 text-brown-400 mb-1" />
              <span className="font-black text-brown-900 dark:text-white text-sm">
                {endAt ? endAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true }) : '---'}
              </span>
              <span className="text-[10px] opacity-60 font-medium">{t('sessions.endTime') || 'Ends at'}</span>
            </div>
          </div>

          {/* Host */}
          <div className="bg-white/50 dark:bg-white/5 p-4 rounded-2xl border border-white/20 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-white/50 dark:border-white/10 shadow-sm flex-shrink-0">
                <img
                  src={host?.avatar || '/default-avatar.png'}
                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                  className="w-full h-full object-cover"
                  alt={host?.name || 'Host'}
                />
              </div>
              <div className="flex flex-col text-left">
                <span className="font-bold text-brown-900 dark:text-white text-sm">
                  {host?.name || t('common.unknownHost')}
                </span>
                <span className="text-[10px] opacity-60 uppercase tracking-widest font-bold">{t('meeting.host')}</span>
              </div>
            </div>
            {isOwner && (
              <span className="px-3 py-1 bg-brown-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full">
                {t('sessions.status.hostedByYou')}
              </span>
            )}
          </div>

          {/* Participants */}
          <div className="bg-white/50 dark:bg-white/5 p-4 rounded-2xl border border-white/20 dark:border-white/10">
            <div className="flex items-center justify-between mb-3">
              <div className="flex flex-col text-left">
                <span className="text-sm font-bold text-brown-900 dark:text-white">{t('meeting.participants')}</span>
                <span className={`text-xs font-medium ${isLimitReached ? 'text-red-500' : 'opacity-60'}`}>
                  {participantCount} / {max} {isLimitReached ? `(${t('sessions.participantsLimitReached') || 'Full'})` : ''}
                </span>
              </div>
              {/* Progress indicator */}
              <div className="flex items-center gap-2">
                <div className="w-16 h-1.5 rounded-full bg-brown-100 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${isLimitReached ? 'bg-red-500' : 'bg-brown-500'}`}
                    style={{ width: `${Math.min((participantCount / max) * 100, 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="flex -space-x-2 overflow-hidden items-center p-1 bg-white/30 dark:bg-white/5 rounded-full px-2">
              {activeParticipants.slice(0, 6).map((p: SessionParticipant, i: number) => {
                const userObj = p.user;
                const avatar = (typeof userObj === 'object' && userObj !== null) ? ((userObj as { avatar?: string; profileImage?: string }).avatar || (userObj as { avatar?: string; profileImage?: string }).profileImage) : '/default-avatar.png';
                const name = (typeof userObj === 'object' && userObj !== null) ? ((userObj as { nickname?: string; username?: string }).nickname || (userObj as { nickname?: string; username?: string }).username) : '';
                return (
                  <div key={i} className="inline-block h-8 w-8 rounded-full ring-2 ring-white dark:ring-brown-800 bg-brown-200 overflow-hidden" title={name || undefined}>
                    <img
                      src={avatar || '/default-avatar.png'}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                      alt={name || ''}
                      className="h-full w-full object-cover"
                    />
                  </div>
                );
              })}
              {participantCount > 6 && (
                <div className="flex items-center justify-center h-8 w-8 rounded-full ring-2 ring-white dark:ring-brown-800 bg-brown-100 dark:bg-white/10 text-[10px] font-bold text-brown-600">
                  +{participantCount - 6}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 space-y-2">
          {isCancelled ? (
            <button
              disabled
              className="w-full py-4 rounded-2xl font-black text-base bg-orange-50 dark:bg-orange-500/5 text-orange-500 cursor-not-allowed flex items-center justify-center gap-3 border border-orange-200 dark:border-orange-500/20"
            >
              <Icon name="x" className="h-5 w-5" />
              {t('sessions.status.cancelled') || 'Cancelled'}
            </button>
          ) : uiStatus === 'active' ? (
            <button
              onClick={() => onEnterRoom(session.id)}
              className="w-full py-4 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-black text-base shadow-xl shadow-red-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3"
            >
              <Icon name="bolt" className="h-5 w-5" />
              {t('sessions.action.join') || 'Enter Room'}
            </button>
          ) : uiStatus === 'upcoming' ? (
            <>
              {isOwner ? (
                <div className="flex gap-2">
                  {canHostEarlyJoin(session, true) ? (
                    <button
                      onClick={() => onEnterRoom(session.id)}
                      className="flex-1 py-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-black text-base shadow-xl shadow-purple-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3"
                    >
                      <Icon name="settings" className="h-5 w-5" />
                      {t('sessions.action.prepare') || 'Prepare Session'}
                    </button>
                  ) : (
                    <button
                      onClick={onClose}
                      className="flex-1 py-4 rounded-2xl bg-white/60 dark:bg-white/10 text-brown-900 dark:text-white font-black text-base shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3"
                    >
                      <Icon name="check" className="h-5 w-5" />
                      {t('sessions.status.hostedByYou')}
                    </button>
                  )}
                  {onCancel && (
                    <button
                      onClick={() => onCancel(session.id)}
                      className="py-4 px-6 rounded-2xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-500 font-bold text-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 border border-orange-500/20"
                    >
                      <Icon name="x" className="h-4 w-4" />
                      {t('sessions.cancel') || 'Cancel'}
                    </button>
                  )}
                </div>
              ) : isParticipant ? (
                <div className="flex gap-2">
                  <button
                    onClick={onClose}
                    className="flex-1 py-4 rounded-2xl bg-white/60 dark:bg-white/10 text-brown-900 dark:text-white font-black text-base shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-3"
                  >
                    <Icon name="check" className="h-5 w-5" />
                    {t('sessions.registered') || 'Registered'}
                  </button>
                  {onUnregister && (
                    <button
                      onClick={() => onUnregister(session.id)}
                      className="py-4 px-6 rounded-2xl bg-red-500/10 hover:bg-red-500/20 text-red-500 font-bold text-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 border border-red-500/20"
                    >
                      <Icon name="x" className="h-4 w-4" />
                      {t('sessions.unregister') || 'Unregister'}
                    </button>
                  )}
                </div>
              ) : (
                <button
                  onClick={onJoin}
                  disabled={isLimitReached}
                  className="w-full py-4 rounded-2xl bg-brown-600 hover:bg-brown-700 text-white font-black text-base shadow-xl shadow-brown-600/20 active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  <Icon name="plus" className="h-5 w-5" />
                  {isLimitReached ? (t('sessions.participantsLimitReached') || 'Full') : t('sessions.action.register')}
                </button>
              )}
            </>
          ) : (
            <button
              disabled
              className="w-full py-4 rounded-2xl font-black text-base bg-gray-100 dark:bg-white/5 text-gray-400 cursor-not-allowed flex items-center justify-center gap-3"
            >
              <Icon name="check" className="h-5 w-5" />
              {t('sessions.finished') || 'Finished'}
            </button>
          )}
        </div>
      </div>

      <UniversalShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        itemType="session"
        itemData={{
          id: session.id,
          title: session.title,
          contentSnippet: session.description
        }}
      />
    </ModalShell>
  );
};
