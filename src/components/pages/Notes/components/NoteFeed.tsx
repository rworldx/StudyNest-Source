import React from 'react';
import Icon from '../../../ui/Icon';
import { UnifiedNote } from '../../../common/UnifiedNoteCard';
import VirtualizedNotesList from '../../../common/VirtualizedNotesList';
import DataRegion from '../../../common/DataRegion';
import { NoteSkeleton } from '../../../common/Skeletons';
import { ExtendedNote } from '../types';
import NoteCard from './NoteCard';

interface NoteFeedProps {
  notes: ExtendedNote[];
  searchedNotes: ExtendedNote[];
  loading: boolean;
  error: string | undefined;
  hasMore: boolean;
  loadMoreRef: React.RefCallback<HTMLDivElement>;
  currentUserId?: string;
  onInteraction: (noteId: string, action: 'like' | 'comment' | 'share') => void;
  onOpenDetail: (note: ExtendedNote) => void;
  onViewProfile: (userId?: string, username?: string) => void;
  onRetry: (note: ExtendedNote) => void;
  onBookmarkToggled: (wasBookmarked: boolean) => void;
  onCreateClick: () => void;
  t: (key: string) => string;
}

const NoteFeed: React.FC<NoteFeedProps> = ({
  notes, searchedNotes, loading, error, hasMore, loadMoreRef,
  currentUserId, onInteraction, onOpenDetail, onViewProfile,
  onRetry, onBookmarkToggled, onCreateClick, t,
}) => (
  <>
    <DataRegion
      isLoading={loading}
      hasData={notes.length > 0}
      error={error}
      skeleton={
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <NoteSkeleton key={i} />
          ))}
        </div>
      }
      empty={
        <div className="glass-content-card text-center py-16">
          <Icon name="file-text" className="h-16 w-16 mx-auto text-brown-400 dark:text-white/30 mb-4" />
          <h3 className="text-xl font-semibold text-brown-800 dark:text-white mb-2">
            {t('notes.noNotesYet')}
          </h3>
          <p className="text-brown-500 dark:text-white/50 mb-6">
            {t('notes.firstToShare')}
          </p>
          <button
            onClick={onCreateClick}
            className="px-6 py-2.5 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-colors"
          >
            {t('notes.addNote')}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {searchedNotes.length > 50 ? (
          <VirtualizedNotesList
            notes={searchedNotes}
            renderRow={(note: ExtendedNote) => (
              <NoteCard
                key={note.id}
                note={note}
                currentUserId={currentUserId}
                onInteraction={onInteraction}
                onOpenDetail={() => onOpenDetail(note)}
                onViewProfile={(id, handle) => onViewProfile(id || undefined, handle || undefined)}
                t={t}
                onRetry={onRetry as (note: UnifiedNote) => void}
                onBookmarkToggled={onBookmarkToggled}
              />
            )}
          />
        ) : (
          searchedNotes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              currentUserId={currentUserId}
              onInteraction={onInteraction}
              onOpenDetail={() => onOpenDetail(note)}
              onViewProfile={(id, handle) => onViewProfile(id || undefined, handle || undefined)}
              t={t}
              onRetry={onRetry as (note: UnifiedNote) => void}
              onBookmarkToggled={onBookmarkToggled}
            />
          ))
        )}
      </div>
    </DataRegion>
    {(hasMore || loading) && <div ref={loadMoreRef} className="load-trigger h-1" />}
  </>
);

export default NoteFeed;
