import React, { useState } from 'react';
import Icon from '../../../ui/Icon';
import { StudySession, SessionParticipant } from '../../../../types';
import { getSessionStatusUI, formatDuration, safeParseStartAt, canHostEarlyJoin } from '../../../../utils/sessionUtils';
import UniversalShareModal from '../../../common/UniversalShareModal';

interface SessionCardProps {
  session: StudySession;
  currentUserId?: string;
  onJoin: () => void;
  onEnterRoom: (sessionId: string) => void;
  onDelete?: (sessionId: string) => void;
  onCancel?: (sessionId: string) => void;
  onUnregister?: (sessionId: string) => void;
  onClick?: () => void;
  isOwner: boolean;
  t: (key: string) => string;
}

export const SessionCard = React.memo<SessionCardProps>(({
  session,
  currentUserId,
  onJoin,
  onEnterRoom,
  onDelete,
  onCancel,
  onUnregister,
  onClick,
  isOwner,
  t
}) => {
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const participants = Array.isArray(session.participants) ? session.participants : [];
  const activeParticipants = participants.filter((p: SessionParticipant) => !p?.leftAt);
  const participantCount = activeParticipants.length;

  const isParticipant = participants.some((p: SessionParticipant) => {
    const userObj = p?.user;
    const uid = (typeof userObj === 'object' && userObj !== null) ? ((userObj as { id?: string; _id?: string }).id || (userObj as { id?: string; _id?: string })._id) : userObj;
    return String(uid) === String(currentUserId) && !p?.leftAt;
  });

  const { status: uiStatus, dateError } = getSessionStatusUI(session);
  const startAt = safeParseStartAt(session);

  const max = session.maxParticipants || 50;
  const isLimitReached = participantCount >= max;
  const canJoin = !isOwner && !isParticipant && !isLimitReached;
  const fillPercent = Math.min((participantCount / max) * 100, 100);

  // Determine current user's role context
  const getUserRoleBadge = () => {
    if (isOwner) return { label: t('meeting.host') || 'Host', color: 'text-yellow-600 dark:text-yellow-400 bg-yellow-500/10 border-yellow-500/20' };
    if (isParticipant) return { label: t('sessions.registered') || 'Registered', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' };
    return null;
  };
  const roleBadge = getUserRoleBadge();

  const statusColors = {
    active: { badge: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/20', dot: 'bg-red-500', accent: 'red' },
    upcoming: { badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20', dot: 'bg-emerald-500', accent: 'emerald' },
    past: { badge: 'bg-gray-500/15 text-gray-500 dark:text-gray-400 border-gray-500/20', dot: 'bg-gray-400', accent: 'gray' },
    cancelled: { badge: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/20', dot: 'bg-orange-500', accent: 'orange' }
  };
  const sc = statusColors[uiStatus as keyof typeof statusColors] || statusColors.past;

  const visibilityIcons = { public: 'globe', partners: 'users', specific: 'lock' } as const;
  const visIcon = visibilityIcons[session.type as keyof typeof visibilityIcons] || 'globe';

  const isCancelled = uiStatus === 'cancelled';

  return (
    <div
      onClick={onClick}
      className={`glass-content-card group cursor-pointer overflow-hidden transition-all duration-300 hover:scale-[1.01] active:scale-[0.99] flex flex-col ${isCancelled ? 'opacity-70' : ''}`}
    >
      {/* Top: Status + Visibility + Role + Actions */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${sc.badge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${sc.dot} ${uiStatus === 'active' ? 'animate-pulse' : ''}`} />
            {isCancelled ? (t('sessions.status.cancelled') || 'Cancelled') : t(`sessions.status.${uiStatus}`)}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold text-brown-500 dark:text-brown-400 uppercase tracking-widest bg-white/40 dark:bg-white/5 border border-white/20">
            <Icon name={visIcon} className="h-3 w-3" />
            {t(`sessions.visibility.${session.type}`) || session.type}
          </span>
          {roleBadge && (
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border ${roleBadge.color}`}>
              {roleBadge.label}
            </span>
          )}
          {dateError && (
            <span className="px-2 py-1 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-full text-[10px] font-bold border border-amber-500/20">
              {t('common.dateIssue') || 'Date issue'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <button
            onClick={(e) => { e.stopPropagation(); setIsShareModalOpen(true); }}
            className="p-1.5 text-brown-400 hover:text-brown-700 dark:hover:text-white transition-colors rounded-lg hover:bg-white/50 dark:hover:bg-white/5"
            title={t('share.title') || 'Share'}
          >
            <Icon name="share" className="h-4 w-4" />
          </button>
          {isOwner && !isCancelled && uiStatus === 'upcoming' && onCancel && (
            <button
              onClick={(e) => { e.stopPropagation(); onCancel(session.id); }}
              className="p-1.5 text-brown-400 hover:text-orange-500 transition-colors rounded-lg hover:bg-orange-50 dark:hover:bg-orange-500/10"
              title={t('sessions.cancel') || 'Cancel session'}
            >
              <Icon name="x" className="h-4 w-4" />
            </button>
          )}
          {isOwner && onDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(session.id); }}
              className="p-1.5 text-brown-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10"
              title={t('common.delete')}
            >
              <Icon name="trash" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Title + Subject */}
      <div className="mb-2">
        <h3 className={`text-base font-bold truncate group-hover:text-brown-700 dark:group-hover:text-brown-200 transition-colors leading-tight ${isCancelled ? 'line-through text-brown-500 dark:text-brown-500' : 'text-brown-900 dark:text-white'}`} title={session.title}>
          {session.title}
        </h3>
        <p className="text-xs font-semibold text-brown-500 dark:text-brown-400 truncate mt-0.5" title={(() => {
          const trans = t(`subjects.${session.subject}`);
          return trans === `subjects.${session.subject}` ? session.subject : trans;
        })()}>
          {(() => {
            const trans = t(`subjects.${session.subject}`);
            return trans === `subjects.${session.subject}` ? session.subject : trans;
          })()}
        </p>
      </div>

      {/* Description */}
      {session.description && (
        <p className="text-xs text-brown-600 dark:text-brown-400 mb-3 leading-relaxed line-clamp-2">
          {session.description}
        </p>
      )}

      {/* Info Grid: Date/Time + Duration */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs text-brown-700 dark:text-brown-300 bg-white/40 dark:bg-white/5 p-2.5 rounded-xl border border-white/30 dark:border-white/10">
          <Icon name="calendar" className="h-3.5 w-3.5 text-brown-400 flex-shrink-0" />
          <div className="flex flex-col min-w-0">
            <span className="font-bold truncate">{startAt ? startAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '---'}</span>
            <span className="text-[10px] opacity-60">{startAt ? startAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true }) : '---'}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-brown-700 dark:text-brown-300 bg-white/40 dark:bg-white/5 p-2.5 rounded-xl border border-white/30 dark:border-white/10">
          <Icon name="clock" className="h-3.5 w-3.5 text-brown-400 flex-shrink-0" />
          <span className="font-bold">{formatDuration(session.durationMinutes || 60)}</span>
        </div>
      </div>

      {/* Participants Bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5">
            <Icon name="users" className="h-3.5 w-3.5 text-brown-400" />
            <span className={`text-xs font-bold ${isLimitReached ? 'text-red-500' : 'text-brown-700 dark:text-brown-300'}`}>
              {participantCount}/{max}
            </span>
          </div>
          {/* Participant Avatars */}
          <div className="flex -space-x-1.5">
            {activeParticipants.slice(0, 4).map((p: SessionParticipant, i: number) => {
              const userObj = p.user;
              const avatar = (typeof userObj === 'object' && userObj !== null) ? ((userObj as { avatar?: string; profileImage?: string }).avatar || (userObj as { avatar?: string; profileImage?: string }).profileImage) : null;
              return (
                <div key={i} className="h-5 w-5 rounded-full ring-1 ring-white dark:ring-brown-800 bg-brown-200 dark:bg-brown-700 overflow-hidden">
                  <img src={avatar || '/default-avatar.png'} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="" className="h-full w-full object-cover" />
                </div>
              );
            })}
            {participantCount > 4 && (
              <div className="flex items-center justify-center h-5 w-5 rounded-full ring-1 ring-white dark:ring-brown-800 bg-brown-100 dark:bg-white/10 text-[8px] font-bold text-brown-600 dark:text-brown-300">
                +{participantCount - 4}
              </div>
            )}
          </div>
        </div>
        {/* Progress bar */}
        <div className="h-1 rounded-full bg-brown-100 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isLimitReached ? 'bg-red-500' : 'bg-brown-500'}`}
            style={{ width: `${fillPercent}%` }}
          />
        </div>
      </div>

      {/* Footer: Host + Action */}
      <div className="flex items-center justify-between pt-3 border-t border-brown-200/50 dark:border-white/5 mt-auto">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex-shrink-0">
            <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-white/50 dark:border-white/10 shadow-sm">
              <img
                src={session.host?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${session.host?.name || 'Host'}`}
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                alt={session.host?.name || t('common.unknownHost')}
                className="w-full h-full object-cover"
              />
            </div>
            {isOwner && (
              <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-brown-600 border-[1.5px] border-white dark:border-brown-900 flex items-center justify-center">
                <Icon name="star" className="w-2 h-2 text-white" />
              </div>
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-brown-900 dark:text-white truncate max-w-[100px]">
              {session.host?.name || t('common.unknownHost')}
            </span>
            <span className="text-[9px] text-brown-400 uppercase tracking-widest font-bold">{t('meeting.host')}</span>
          </div>
        </div>

        {/* Action Buttons */}
        {isCancelled ? (
          <span className="px-3 py-1.5 bg-orange-500/10 text-orange-500 rounded-xl text-[10px] font-bold border border-orange-500/20 uppercase tracking-widest">
            {t('sessions.status.cancelled') || 'Cancelled'}
          </span>
        ) : (uiStatus === 'active' && (isParticipant || isOwner)) ? (
          <button
            onClick={(e) => { e.stopPropagation(); onEnterRoom(session.id); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl text-xs font-bold shadow-lg shadow-red-500/20 transition-all active:scale-95"
          >
            <Icon name="bolt" className="w-3.5 h-3.5" />
            {t('sessions.action.join')}
          </button>
        ) : uiStatus === 'active' && canJoin ? (
          <button
            onClick={(e) => { e.stopPropagation(); onJoin(); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl text-xs font-bold shadow-lg shadow-red-500/20 transition-all active:scale-95"
          >
            <Icon name="play" className="w-3.5 h-3.5" />
            {t('sessions.action.join')}
          </button>
        ) : uiStatus === 'upcoming' && isOwner && canHostEarlyJoin(session, true) ? (
          <button
            onClick={(e) => { e.stopPropagation(); onEnterRoom(session.id); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-purple-500/20 transition-all active:scale-95"
          >
            <Icon name="settings" className="w-3.5 h-3.5" />
            {t('sessions.action.prepare') || 'Prepare Session'}
          </button>
        ) : uiStatus === 'upcoming' && isOwner ? (
          <span className="px-3 py-1.5 bg-brown-500/10 text-brown-600 dark:text-brown-400 rounded-lg text-[10px] font-black uppercase tracking-widest border border-brown-500/20">
            {t('sessions.status.hostedByYou') || 'Host'}
          </span>
        ) : uiStatus === 'upcoming' && isParticipant ? (
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 px-3 py-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg text-[10px] font-bold border border-emerald-500/20">
              <Icon name="check" className="w-3 h-3" />
              {t('sessions.registered') || 'Registered'}
            </span>
            {onUnregister && (
              <button
                onClick={(e) => { e.stopPropagation(); onUnregister(session.id); }}
                className="p-1.5 text-brown-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10"
                title={t('sessions.unregister') || 'Unregister'}
              >
                <Icon name="x" className="w-3 h-3" />
              </button>
            )}
          </div>
        ) : uiStatus === 'upcoming' && canJoin ? (
          <button
            onClick={(e) => { e.stopPropagation(); onJoin(); }}
            className="flex items-center gap-1.5 px-4 py-2 bg-brown-700 hover:bg-brown-800 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95"
          >
            <Icon name="calendar" className="w-3.5 h-3.5" />
            {t('sessions.action.register')}
          </button>
        ) : uiStatus === 'upcoming' && isLimitReached ? (
          <span className="px-3 py-1.5 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/20">
            {t('sessions.participantsLimitReached') || 'Full'}
          </span>
        ) : uiStatus === 'past' ? (
          <span className="text-[10px] font-bold text-brown-400 uppercase tracking-widest px-3 py-1.5 rounded-lg bg-gray-100/50 dark:bg-white/5 border border-gray-200/50 dark:border-white/5">
            {t('sessions.finished') || 'Finished'}
          </span>
        ) : null}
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
    </div>
  );
});
