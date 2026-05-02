import React from 'react';

import Icon from '../../ui/Icon';
import NoteDetailOverlay from '../../common/NoteDetailOverlay';
import UserProfileSlideOver from '../../common/UserProfileSlideOver';
import PartnerPickerModal from '../../common/PartnerPickerModal';
import { apiService } from '../../../services/api';
import { type BookmarkedNote } from '../../../utils/bookmarks';

import { useNotesData } from './hooks/useNotesData';
import { useNoteCreation } from './hooks/useNoteCreation';
import NoteFilters from './components/NoteFilters';
import NoteFeed from './components/NoteFeed';
import CreateNoteModal from './components/CreateNoteModal';
import { CreateNoteState } from './types';

const Notes: React.FC = () => {
  const d = useNotesData();
  const c = useNoteCreation({
    user: d.user,
    prepend: d.prepend,
    updateItem: d.updateItem,
    trackAction: d.trackAction,
    checkRestriction: d.checkRestriction,
    t: d.t,
  });

  if (d.error) {
    return (
      <div className="page-glass-wrapper max-w-4xl">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-red-500 mb-4">{d.error}</p>
            <button
              onClick={d.refresh}
              className="px-4 py-2 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-glass-wrapper max-w-4xl">
      {/* Header */}
      <div className="page-glass-header flex items-center justify-between">
        <div>
          <h1>{d.t('notes.notes')}</h1>
          <p>{d.t('notes.headerSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => c.setShowCreateForm(true)}
            className="flex items-center px-5 py-2.5 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-colors"
          >
            <Icon name="plus" className="h-5 w-5 mr-2" />
            {d.t('notes.addNote')}
          </button>
        </div>
      </div>

      <NoteFilters
        activeTab={d.activeTab}
        setActiveTab={d.setActiveTab}
        searchTerm={d.searchTerm}
        setSearchTerm={d.setSearchTerm}
        t={d.t}
      />

      <NoteFeed
        notes={d.notes}
        searchedNotes={d.searchedNotes}
        loading={d.loading}
        error={d.error}
        hasMore={d.hasMore}
        loadMoreRef={d.loadMoreRef}
        currentUserId={d.user?.id}
        onInteraction={d.handleNoteInteraction}
        onOpenDetail={d.openNote}
        onViewProfile={(id, handle) => {
          d.setViewingProfileId(id || null);
          d.setViewingUsername(handle || null);
        }}
        onRetry={c.handleRetryNote}
        onBookmarkToggled={d.showBookmarkToast}
        onCreateClick={() => c.setShowCreateForm(true)}
        t={d.t}
      />

      {c.showCreateForm && (
        <CreateNoteModal
          note={c.newNote as CreateNoteState}
          setNote={c.setNewNote as React.Dispatch<React.SetStateAction<CreateNoteState>>}
          visibilityOptions={c.visibilityOptions}
          onSave={c.handleCreateNote}
          onClose={() => c.setShowCreateForm(false)}
          onFileUpload={c.handleFileUpload}
          onOpenPartnerPicker={() => c.setShowPartnerPicker(true)}
          t={d.t}
          isLimited={d.isLimited}
        />
      )}

      {c.showPartnerPicker && (
        <PartnerPickerModal
          initialSelected={c.newNote.specificUsers}
          onClose={() => c.setShowPartnerPicker(false)}
          onDone={(ids) => {
            c.setNewNote(prev => ({ ...prev, specificUsers: ids }));
            c.setShowPartnerPicker(false);
          }}
        />
      )}

      {/* Toast Notification */}
      {d.showToast && (
        <div className="fixed top-4 right-4 bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg z-[10001] transform transition-all duration-300">
          <div className="flex items-center space-x-2">
            <span className="inline-block h-4 w-4 rounded-full bg-green-500" />
            <span>{d.toastMessage}</span>
          </div>
        </div>
      )}

      {d.activeNote && d.panelPhase !== 'closed' && (
        <NoteDetailOverlay
          note={d.activeNote}
          phase={d.panelPhase}
          onClose={d.closePanel}
          onViewProfile={(id) => {
            d.setViewingProfileId(id || null);
            d.setViewingUsername(null);
          }}
          isBookmarked={d.isBookmarked(d.activeNote.id)}
          onBookmarkToggle={async () => {
            const wasBookmarked = d.isBookmarked(d.activeNote!.id);
            try {
              if (wasBookmarked) await apiService.unsaveNote(d.activeNote!.id);
              else await apiService.saveNote(d.activeNote!.id);
              d.toggleBookmark(d.activeNote as unknown as BookmarkedNote);
              d.showBookmarkToast(wasBookmarked);
            } catch (error) {
              console.error('Failed to toggle bookmark:', error);
            }
          }}
        />
      )}

      <UserProfileSlideOver
        isOpen={!!(d.viewingProfileId || d.viewingUsername)}
        userId={d.viewingProfileId}
        username={d.viewingUsername}
        onClose={() => {
          d.setViewingProfileId(null);
          d.setViewingUsername(null);
        }}
      />
    </div>
  );
};

export default Notes;
