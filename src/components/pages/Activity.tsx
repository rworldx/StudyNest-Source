import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import Icon, { IconName } from '../ui/Icon';
import UnifiedNoteCard from '../common/UnifiedNoteCard';
import UserProfileSlideOver from '../common/UserProfileSlideOver';
import { useScrollPersistence } from '../../contexts/NavigationContext';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { useAuth } from '../../contexts/AuthContext';
import { isBookmarked, toggleBookmark } from '../../utils/bookmarks';
import { NoteSkeleton } from '../common/Skeletons';
import DataRegion from '../common/DataRegion';
import SEO from '../common/SEO';

type NoteCardItem = {
  id: string;
  userId: string;
  userName: string;
  username?: string;
  userAvatar?: string;
  timestamp: string;
  likes: number;
  comments: import('../../types').NoteComment[];
  shares: number;
  viewCount: number;
  isLiked: boolean;
  visibility: string;
  content: string;
  mediaUrl?: string;
  mediaType?: string;
  mediaUrls?: string[];
  mediaTypes?: string[];
};

interface ActivityItem {
  noteId?: string;
  likedAt?: string;
  commentDate?: string;
  preview?: string;
}

interface NoteAttachment {
  url?: string;
  type?: string;
}

// ── Shared helpers for both tabs ─────────────────────────────────────────────

function transformNoteToCard(
  note: Record<string, unknown>,
  item: ActivityItem,
  overrides: Partial<NoteCardItem>,
): NoteCardItem {
  const attachments = Array.isArray(note.attachments) ? (note.attachments as NoteAttachment[]) : [];
  const mediaUrls = attachments.map((att) => att.url).filter(Boolean) as string[];
  const mediaTypes = attachments.map((att) => {
    const type = att.type;
    if (type === 'image') return 'photo';
    if (type === 'video') return 'video';
    return 'document';
  }).filter(Boolean) as string[];

  const author = typeof note.author === 'object' ? note.author : null;
  return {
    id: (note._id || note.id || item.noteId) as string,
    userId: (author as { _id?: string; id?: string } | null)?._id || (author as { id?: string } | null)?.id || (typeof note.author === 'string' ? note.author as string : '') || (note.userId as string) || '',
    userName: (author as { nickname?: string; username?: string } | null)?.nickname || (author as { username?: string } | null)?.username || 'User',
    username: (author as { username?: string } | null)?.username,
    userAvatar: (author as { profileImage?: string; avatar?: string } | null)?.profileImage || (author as { avatar?: string } | null)?.avatar || '/default-avatar.png',
    timestamp: (note.createdAt as string) || '',
    likes: typeof note.likeCount === 'number' ? note.likeCount : 0,
    comments: Array.isArray(note.comments) ? note.comments as import('../../types').NoteComment[] : [],
    shares: (note.shares as number) || 0,
    viewCount: typeof note.viewCount === 'number' ? note.viewCount : 0,
    isLiked: false,
    visibility: (note.visibility as string) || 'public',
    content: (note.content as string) || item.preview || '',
    mediaUrl: (note.mediaUrls as string[])?.[0] || '',
    mediaType: (note.mediaTypes as string[])?.[0] || 'photo',
    mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
    mediaTypes: mediaTypes.length > 0 ? mediaTypes : undefined,
    ...overrides,
  };
}

async function fetchNotesInBatches(
  items: ActivityItem[],
  overridesPerItem: (item: ActivityItem) => Partial<NoteCardItem>,
): Promise<NoteCardItem[]> {
  const fullNotes: NoteCardItem[] = [];
  const batchSize = 3;

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchPromises = batch.map(async (item) => {
      if (!item.noteId) return null;
      try {
        const note = await apiService.getNote(item.noteId) as unknown as Record<string, unknown>;
        return transformNoteToCard(note, item, overridesPerItem(item));
      } catch (error) {
        console.error(`Failed to fetch note ${item.noteId}:`, error);
        return null;
      }
    });

    const batchResults = await Promise.all(batchPromises);
    fullNotes.push(...(batchResults.filter(Boolean) as NoteCardItem[]));

    if (i + batchSize < items.length) {
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }

  return fullNotes;
}

const TABS: { id: 'likes' | 'comments'; label: string; icon: IconName }[] = [
  { id: 'likes', label: 'Likes', icon: 'heart' },
  { id: 'comments', label: 'Comments', icon: 'message' },
];

const Activity: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab] = useState<'likes' | 'comments'>('likes');
  useScrollPersistence(`/activity/${tab}`);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [viewingUsername, setViewingUsername] = useState<string | null>(null);

  const openNoteDetail = useCallback((note: NoteCardItem) => {
    const id = note.id;
    if (id) navigate(`/dashboard?tab=notes&noteId=${id}`);
  }, [navigate]);

  // Infinite scroll for likes
  const fetchLikes = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    try {
      const items = await apiService.getMyLikesActivity();
      if (!items || !Array.isArray(items) || items.length === 0) {
        return { data: [], pagination: { hasMore: false, nextCursor: null } };
      }

      // Deduplicate by noteId — keep the most recent like per note
      const uniqueNotesMap = new Map<string, ActivityItem>();
      (items as ActivityItem[]).forEach((item) => {
        const noteId = item.noteId;
        if (!noteId) return;
        if (!uniqueNotesMap.has(noteId)) {
          uniqueNotesMap.set(noteId, item);
        } else {
          const existing = uniqueNotesMap.get(noteId)!;
          if (new Date(item.likedAt ?? '') > new Date(existing.likedAt ?? '')) {
            uniqueNotesMap.set(noteId, item);
          }
        }
      });

      const deduplicatedItems = Array.from(uniqueNotesMap.values());
      const startIndex = cursor ? parseInt(cursor, 10) : 0;
      const endIndex = startIndex + (limit || 20);
      const paginatedItems = deduplicatedItems.slice(startIndex, endIndex);

      const fullNotes = await fetchNotesInBatches(paginatedItems, (item) => ({
        isLiked: true,
        timestamp: item.likedAt || '',
      }));

      return {
        data: fullNotes,
        pagination: {
          hasMore: endIndex < deduplicatedItems.length,
          nextCursor: endIndex < deduplicatedItems.length ? endIndex.toString() : null
        }
      };
    } catch (error) {
      console.error('Failed to fetch likes:', error);
      return { data: [], pagination: { hasMore: false, nextCursor: null } };
    }
  }, []);

  const {
    data: likes,
    loading: loadingLikes,
    hasMore: hasMoreLikes,
    loadMoreRef: loadMoreRefLikes,
    reset: resetLikes,
    removeItem: removeItemLikes
  } = useInfiniteScroll<NoteCardItem>(fetchLikes, 20, 'activity_likes');

  // Infinite scroll for comments
  const fetchComments = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    try {
      const items = await apiService.getMyCommentsActivity();
      if (!items || !Array.isArray(items) || items.length === 0) {
        return { data: [], pagination: { hasMore: false, nextCursor: null } };
      }

      const startIndex = cursor ? parseInt(cursor, 10) : 0;
      const endIndex = startIndex + (limit || 20);
      const paginatedItems = (items as ActivityItem[]).slice(startIndex, endIndex);

      const fullNotes = await fetchNotesInBatches(paginatedItems, (item) => ({
        timestamp: item.commentDate || '',
      }));

      return {
        data: fullNotes,
        pagination: {
          hasMore: endIndex < items.length,
          nextCursor: endIndex < items.length ? endIndex.toString() : null
        }
      };
    } catch (error) {
      console.error('Failed to fetch comments:', error);
      return { data: [], pagination: { hasMore: false, nextCursor: null } };
    }
  }, []);

  const {
    data: comments,
    loading: loadingComments,
    hasMore: hasMoreComments,
    loadMoreRef: loadMoreRefComments,
    reset: resetComments,
    removeItem: removeItemComments
  } = useInfiniteScroll<NoteCardItem>(fetchComments, 20, 'activity_comments');

  // Handle global deletion events
  useEffect(() => {
    const handler = (e: Event) => {
      const noteId = (e as CustomEvent<{ noteId: string }>).detail?.noteId;
      if (noteId) {
        removeItemLikes(n => n.id === noteId);
        removeItemComments(n => n.id === noteId);
      }
    };
    window.addEventListener('studynest:note-deleted', handler);
    return () => window.removeEventListener('studynest:note-deleted', handler);
  }, [removeItemLikes, removeItemComments]);

  // Handle tab switching
  const handleTabSwitch = useCallback((newTab: 'likes' | 'comments') => {
    setTab(newTab);
    if (newTab === 'likes' && likes.length === 0) {
      resetLikes();
    } else if (newTab === 'comments' && comments.length === 0) {
      resetComments();
    }
  }, [likes.length, comments.length, resetLikes, resetComments]);

  // Initialize likes on mount - only once
  const hasInitialized = React.useRef(false);
  useEffect(() => {
    if (!hasInitialized.current) {
      hasInitialized.current = true;
      resetLikes();
    }
  }, [resetLikes]);

  // Handle like/unlike in the Likes tab - remove from list if unliked
  const handleLikeToggle = useCallback((_noteId: string, state: { liked: boolean; likeCount: number }) => {
    if (tab === 'likes' && !state.liked) {
      // User unliked the note - refresh to remove it from the Likes list
      setTimeout(() => resetLikes(), 500);
    }
  }, [tab, resetLikes]);

  const loading = tab === 'likes' ? loadingLikes : loadingComments;
  const hasMore = tab === 'likes' ? hasMoreLikes : hasMoreComments;
  const loadMoreRef = tab === 'likes' ? loadMoreRefLikes : loadMoreRefComments;

  const currentItems = tab === 'likes' ? likes : comments;
  const currentCount = currentItems.length;

  const renderNoteList = (notes: NoteCardItem[], keyPrefix: string) => (
    <div className="space-y-3 sm:space-y-4">
      {notes.map((note) => (
        <UnifiedNoteCard
          key={`${keyPrefix}-${note.id}`}
          note={note}
          onOpenDetail={() => openNoteDetail(note)}
          onViewProfile={(userId, username) => {
            setViewingProfileId(userId || null);
            setViewingUsername(username || null);
          }}
          onShare={() => {}}
          onBookmarkClick={async () => {
            const wasBookmarked = isBookmarked(note.id);
            try {
              if (wasBookmarked) await apiService.unsaveNote(note.id);
              else await apiService.saveNote(note.id);
            } catch (err) { console.warn('Bookmark toggle failed:', err); }
            toggleBookmark(note);
          }}
          onLikeToggle={tab === 'likes' ? (noteId, state) => handleLikeToggle(noteId, state) : undefined}
          isBookmarked={isBookmarked(note.id)}
          isOwner={note.userId === user?.id}
        />
      ))}
      {hasMore && <div ref={loadMoreRef} className="h-1" />}
    </div>
  );

  return (
    <div className="page-glass-wrapper max-w-4xl">
      <SEO title="Activity" />

      {/* Header */}
      <div className="page-glass-header flex items-center justify-between">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2">
              Activity
              {currentCount > 0 && (
                <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 text-xs font-bold bg-brown-600 text-white rounded-full flex-shrink-0">
                  {currentCount > 99 ? '99+' : currentCount}
                </span>
              )}
            </h1>
            {currentCount > 0 && (
              <p>{currentCount} {tab === 'likes' ? 'liked notes' : 'commented notes'}</p>
            )}
          </div>
        </div>
      </div>

      {/* Tab Filter Bar */}
      <div className="glass-filter-bar">
        <div className="flex gap-2 overflow-x-auto">
          {TABS.map(({ id, label, icon }) => {
            const selected = tab === id;
            const count = id === 'likes' ? likes.length : comments.length;
            return (
              <button
                key={id}
                onClick={() => handleTabSwitch(id)}
                className={`glass-inset-btn whitespace-nowrap inline-flex items-center gap-2 ${selected ? 'active' : ''}`}
              >
                <Icon name={icon} className="h-4 w-4" />
                <span>{label}</span>
                {count > 0 && (
                  <span className={`min-w-[1.4rem] px-1.5 py-0.5 text-[10px] font-bold rounded-full text-center ${selected
                    ? 'bg-white/20 text-white'
                    : 'bg-brown-100 dark:bg-brown-800 text-brown-600 dark:text-brown-400'
                    }`}>
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <DataRegion
        isLoading={loading}
        hasData={currentCount > 0}
        skeleton={
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <NoteSkeleton key={i} />
            ))}
          </div>
        }
        empty={
          <div className="glass-content-card text-center py-16">
            <div className="text-5xl mb-4">{tab === 'likes' ? '❤️' : '💬'}</div>
            <h3 className="text-xl font-semibold text-brown-800 dark:text-white mb-2">
              No {tab} yet
            </h3>
            <p className="text-brown-500 dark:text-white/50">
              {tab === 'likes' ? 'Notes you like will appear here' : 'Notes you comment on will appear here'}
            </p>
          </div>
        }
      >
        {renderNoteList(currentItems, tab)}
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

export default Activity;
