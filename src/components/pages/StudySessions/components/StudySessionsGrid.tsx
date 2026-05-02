import React from 'react';
import { StudySession } from '../../../../types';
import { SessionCard } from './SessionCard';
import Icon from '../../../ui/Icon';

interface StudySessionsGridProps {
  sessions: StudySession[];
  loading: boolean;
  hasMore: boolean;
  loadMore: () => void;
  currentUserId?: string;
  onJoin: (session: StudySession) => void;
  onEnterRoom: (id: string) => void;
  onDelete: (id: string) => void;
  onCancel?: (id: string) => void;
  onUnregister?: (id: string) => void;
  onSelect: (session: StudySession) => void;
  t: (key: string) => string;
}

export const StudySessionsGrid: React.FC<StudySessionsGridProps> = ({
  sessions,
  loading,
  hasMore,
  loadMore,
  currentUserId,
  onJoin,
  onEnterRoom,
  onDelete,
  onCancel,
  onUnregister,
  onSelect,
  t,
}) => {
  if (sessions.length === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white/40 dark:bg-white/5 rounded-[2.5rem] border border-white/40 dark:border-white/10 shadow-sm">
        <div className="w-24 h-24 mb-6 rounded-full bg-brown-100 dark:bg-brown-900/50 flex items-center justify-center">
          <Icon name="calendar" className="h-10 w-10 text-brown-400" />
        </div>
        <h3 className="text-xl font-bold text-brown-900 dark:text-white mb-2">{t('sessions.noSessionsFound')}</h3>
        <p className="text-brown-600 dark:text-brown-400 max-w-sm font-medium">
          {t('sessions.noSessionsSubtitle')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {sessions.map((session) => (
          <SessionCard
            key={session.id || session._id}
            session={session}
            currentUserId={currentUserId}
            onJoin={() => onJoin(session)}
            onEnterRoom={onEnterRoom}
            onDelete={onDelete}
            onCancel={onCancel}
            onUnregister={onUnregister}
            onClick={() => onSelect(session)}
            isOwner={Boolean(session.host?.id && String(session.host.id) === String(currentUserId))}
            t={t}
          />
        ))}
      </div>

      {hasMore && (
        <div className="flex justify-center pt-4">
          <button
            onClick={loadMore}
            disabled={loading}
            className="group px-8 py-3.5 bg-white/80 dark:bg-brown-900/40 backdrop-blur-md rounded-2xl border border-white dark:border-white/10 text-brown-900 dark:text-white font-black transition-all hover:scale-105 active:scale-95 shadow-xl hover:shadow-2xl disabled:opacity-50 flex items-center gap-3"
          >
            {loading ? (
              <div className="h-5 w-5 border-2 border-brown-500 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Icon name="chevron-right" className="h-5 w-5 rotate-90 group-hover:translate-y-1 transition-transform" />
            )}
            {t('common.loadMore')}
          </button>
        </div>
      )}

      {loading && sessions.length > 0 && (
        <div className="flex justify-center py-6">
          <div className="h-8 w-8 border-4 border-brown-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
};
