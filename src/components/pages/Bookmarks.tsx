import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { isBookmarked, type BookmarkedNote } from '../../utils/bookmarks';
import { apiService } from '../../services/api';
import { useScrollPersistence } from '../../contexts/NavigationContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import usePagePerformance from '../../hooks/usePagePerformance';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { NoteSkeleton } from '../common/Skeletons';
import DataRegion from '../common/DataRegion';
import SEO from '../common/SEO';
import UnifiedNoteCard from '../common/UnifiedNoteCard';
import UserProfileSlideOver from '../common/UserProfileSlideOver';

type NavigatorWithShare = Navigator & { share?: (data: { title: string; text: string; url: string }) => Promise<void> };

interface ServerNote {
  _id?: string;
  id?: string;
  userId?: string;
  authorId?: string;
  userName?: string;
  username?: string;
  userAvatar?: string;
  content?: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaUrls?: string[];
  mediaTypes?: string[];
  publishedAt?: string;
  timestamp?: string;
  visibility?: string;
  commentCount?: number;
  comments?: unknown[];
  likes?: number;
  shares?: number;
  viewCount?: number;
  author?: {
    _id?: string;
    nickname?: string;
    username?: string;
    profileImage?: string;
  };
}

interface ExtendedBookmarkedNote extends BookmarkedNote {
  username?: string;
  mediaUrls?: string[];
  mediaTypes?: string[];
  viewCount?: number;
}

const NoteCard: React.FC<{ note: ExtendedBookmarkedNote; onUnbookmark: (id: string) => void; onOpenDetail: () => void; onViewProfile: (note: ExtendedBookmarkedNote) => void; currentUserId?: string }> = ({ note, onUnbookmark, onOpenDetail, onViewProfile, currentUserId }) => {
  const comments = Array.isArray(note.comments) ? note.comments : [];
  const handleShare = async () => {
    const url = window.location.href;
    const nav = navigator as NavigatorWithShare;
    try {
      if (nav.share) await nav.share({ title: 'StudyNest Note', text: note.content, url });
      else await navigator.clipboard.writeText(url);
    } catch (err) {
      console.warn('Share failed:', err);
    }
  };
  return (
    <UnifiedNoteCard
      note={{
        id: note.id,
        userId: note.userId,
        userName: note.userName || 'User',
        username: note.username,
        userAvatar: note.userAvatar,
        content: note.content || '',
        mediaUrl: note.mediaUrl,
        mediaType: note.mediaType as 'photo' | 'video' | 'document' | undefined,
        mediaUrls: note.mediaUrls,
        mediaTypes: note.mediaTypes,
        timestamp: note.timestamp || new Date().toISOString(),
        visibility: (note.visibility || 'public') as 'public' | 'partners' | 'only_me' | 'specific',
        likes: Number(note.likes || 0),
        comments,
        shares: Number(note.shares || 0),
        viewCount: Number(note.viewCount || 0),
        commentCount: note.commentCount,
      }}
      onOpenDetail={onOpenDetail}
      onViewProfile={() => onViewProfile(note)}
      onShare={handleShare}
      onBookmarkClick={() => onUnbookmark(note.id)}
      isBookmarked={isBookmarked(note.id)}
      isOwner={note.userId === currentUserId}
      onDelete={async (id) => {
        try { await apiService.deleteNote(id); } catch (err) { console.warn('Delete failed:', err); }
        try { await apiService.unsaveNote(id); } catch (err) { console.warn('Unsave failed:', err); }
        window.dispatchEvent(new Event('studynest:bookmarks-updated'));
      }}
    />
  );
};

const Bookmarks: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  useScrollPersistence('/bookmarks');
  const { user: authUser } = useAuth();
  const { trackAction } = usePagePerformance('bookmarks');
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [viewingUsername, setViewingUsername] = useState<string | null>(null);

  // Infinite scroll implementation for bookmarks
  const fetchBookmarks = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    try {
      const server = await apiService.getSavedNotes();
      if (Array.isArray(server)) {
        const serverAdjusted = (server as ServerNote[]).map((n) => {
          const author = n.author || {};
          const noteId = n._id || n.id;
          return {
            id: String(noteId),
            userId: n.userId || n.authorId || author._id,
            userName: n.userName || author.nickname || author.username,
            username: author.username || n.username,
            userAvatar: n.userAvatar || author.profileImage,
            content: n.content,
            mediaUrl: n.mediaUrl,
            mediaType: n.mediaType,
            mediaUrls: n.mediaUrls,
            mediaTypes: n.mediaTypes,
            timestamp: n.publishedAt || n.timestamp,
            visibility: n.visibility || 'public',
            commentCount: typeof n.commentCount === 'number' ? n.commentCount : (Array.isArray(n.comments) ? n.comments.length : 0),
          } as ExtendedBookmarkedNote;
        });

        // Simulate pagination since API might not support it yet
        const startIndex = cursor ? parseInt(cursor, 10) : 0;
        const endIndex = startIndex + (limit || 20);
        const paginatedItems = serverAdjusted.slice(startIndex, endIndex);

        return {
          data: paginatedItems,
          pagination: {
            hasMore: endIndex < serverAdjusted.length,
            nextCursor: endIndex < serverAdjusted.length ? endIndex.toString() : null
          }
        };
      } else {
        return { data: [], pagination: { hasMore: false, nextCursor: null } };
      }
    } catch (error) {
      console.error('Failed to fetch bookmarks:', error);
      return { data: [], pagination: { hasMore: false, nextCursor: null } };
    }
  }, []);

  const {
    data: items,
    loading,
    hasMore,
    loadMoreRef,
    reset: resetBookmarks,
    removeItem
  } = useInfiniteScroll<ExtendedBookmarkedNote>(fetchBookmarks, 20, 'bookmarks');

  // Handle Note Detail
  const openNoteDetail = useCallback((note: ExtendedBookmarkedNote) => {
    const id = note.id;
    if (id) navigate(`/dashboard?tab=notes&noteId=${id}`);
  }, [navigate]);

  // Handle global deletion events
  useEffect(() => {
    const handler = (e: Event) => {
      const noteId = (e as CustomEvent<{ noteId: string }>).detail?.noteId;
      if (noteId) {
        removeItem(n => n.id === noteId);
      }
    };
    window.addEventListener('studynest:note-deleted', handler);
    return () => window.removeEventListener('studynest:note-deleted', handler);
  }, [removeItem]);

  // Listen for bookmark updates and refresh
  useEffect(() => {
    const onUpdate = () => { resetBookmarks(); };
    window.addEventListener('studynest:bookmarks-updated', onUpdate);
    return () => {
      window.removeEventListener('studynest:bookmarks-updated', onUpdate);
    };
  }, [resetBookmarks]);

  const handleUnbookmark = useCallback((id: string) => {
    const note = items.find(n => n.id === id);
    if (!note) return;
    apiService.unsaveNote(id).catch(err => console.warn('Unsave failed:', err));
    // Refresh the list to remove the unbookmarked item
    resetBookmarks();
    trackAction('bookmark_note');
  }, [items, resetBookmarks, trackAction]);

  const onViewProfile = useCallback((note: ExtendedBookmarkedNote) => {
    setViewingProfileId(note.userId || null);
    setViewingUsername(note.username || null);
  }, []);




  return (
    <div className="page-glass-wrapper max-w-4xl">
      <SEO title="Bookmarks" />

      {/* Header */}
      <div className="page-glass-header flex items-center justify-between">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2">
              {t('common.bookmarks') || 'Bookmarks'}
              {items.length > 0 && (
                <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 text-xs font-bold bg-brown-600 text-white rounded-full flex-shrink-0">
                  {items.length > 99 ? '99+' : items.length}
                </span>
              )}
            </h1>
            {items.length > 0 && (
              <p>{items.length} saved {items.length === 1 ? 'note' : 'notes'}</p>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <DataRegion
        isLoading={loading}
        hasData={items.length > 0}
        skeleton={
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <NoteSkeleton key={i} />
            ))}
          </div>
        }
        empty={
          <div className="glass-content-card text-center py-16">
            <div className="text-5xl mb-4">🔖</div>
            <h3 className="text-xl font-semibold text-brown-800 dark:text-white mb-2">
              No bookmarks yet
            </h3>
            <p className="text-brown-500 dark:text-white/50">
              {t('notes.bookmarksEmpty') || 'Save notes to find them here'}
            </p>
          </div>
        }
      >
        <div className="space-y-3 sm:space-y-4">
          {items.map((n) => (
            <NoteCard
              key={n.id}
              note={n}
              onUnbookmark={handleUnbookmark}
              onOpenDetail={() => openNoteDetail(n)}
              onViewProfile={(note) => onViewProfile(note)}
              currentUserId={authUser?.id}
            />
          ))}
          {hasMore && <div ref={loadMoreRef} className="h-1" />}
        </div>
      </DataRegion>

      {/* User Profile Slide-Over */}
      <UserProfileSlideOver
        isOpen={!!(viewingProfileId || viewingUsername)}
        userId={viewingProfileId}
        username={viewingUsername}
        onClose={() => {
          setViewingProfileId(null);
          setViewingUsername(null);
        }}
      />
    </div>
  );
};

export default Bookmarks;
