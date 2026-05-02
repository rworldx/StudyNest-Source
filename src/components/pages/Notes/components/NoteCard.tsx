import React from 'react';
import UnifiedNoteCard, { UnifiedNote } from '../../../common/UnifiedNoteCard';
import { apiService } from '../../../../services/api';
import { NoteComment } from '../../../../types';
import { isBookmarked, toggleBookmark, type BookmarkedNote } from '../../../../utils/bookmarks';
import { ExtendedNote } from '../types';

const NoteCard = React.memo<{
  note: ExtendedNote;
  currentUserId?: string;
  onInteraction?: (noteId: string, action: 'like' | 'comment' | 'share', data?: unknown) => void;
  onOpenDetail: () => void;
  onViewProfile?: (userId?: string, username?: string) => void;
  t: (key: string) => string;
  onRetry?: (note: UnifiedNote) => void;
  onBookmarkToggled?: (wasBookmarked: boolean) => void;
}>(({ note, currentUserId, onOpenDetail, onViewProfile, onRetry }) => {
  return (
    <UnifiedNoteCard
      note={{
        id: note.id,
        userId: note.userId,
        userName: note.userName,
        username: note.username,
        userAvatar: note.userAvatar,
        content: note.content,
        mediaUrl: note.mediaUrl,
        mediaType: note.mediaType,
        mediaUrls: note.mediaUrls,
        mediaTypes: note.mediaTypes,
        timestamp: note.timestamp,
        visibility: note.visibility,
        likes: note.likes,
        comments: note.comments,
        shares: note.shares,
        viewCount: note.viewCount,
        commentCount: note.commentCount,
        isLiked: note.isLiked,
        status: note.status,
      }}
      onOpenDetail={onOpenDetail}
      onViewProfile={(id, handle) => onViewProfile && onViewProfile(id, handle)}
      onRetry={onRetry}
      onShare={() => { }}
      onBookmarkClick={async () => {
        const wasBookmarked = isBookmarked(note.id);
        try {
          if (wasBookmarked) await apiService.unsaveNote(note.id);
          else await apiService.saveNote(note.id);
        } catch { /* ignore */ }
        let fullComments: NoteComment[] = [];
        try { fullComments = (await apiService.getComments(note.id)) as unknown as NoteComment[]; } catch { /* ignore */ }
        toggleBookmark({
          id: note.id,
          userId: note.userId,
          userName: note.userName,
          userAvatar: note.userAvatar,
          content: note.content,
          mediaUrl: note.mediaUrl,
          mediaType: note.mediaType,
          mediaUrls: note.mediaUrls,
          mediaTypes: note.mediaTypes,
          timestamp: note.timestamp,
          visibility: note.visibility,
          likes: note.likes,
          comments: (fullComments && Array.isArray(fullComments)) ? fullComments : (note.comments || []),
          shares: note.shares,
        } as BookmarkedNote);
      }}
      isBookmarked={isBookmarked(note.id)}
      isOwner={note.userId === currentUserId}
      onDelete={async (id) => {
        try {
          await apiService.deleteNote(id);
          window.dispatchEvent(new Event('studynest:notes-updated'));
        } catch { /* ignore deletion error */ }
      }}
    />
  );
});

export default NoteCard;
