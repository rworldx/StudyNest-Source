import React, { useCallback, useEffect, useState } from 'react';
import { isBookmarked, toggleBookmark } from '../../utils/bookmarks';
import { apiService } from '../../services/api';
import Icon from '../ui/Icon';
import UnifiedNoteCard from '../common/UnifiedNoteCard';
import UserProfileSlideOver from '../common/UserProfileSlideOver';
import { HomeFeedSkeleton } from '../common/Skeletons';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Note, Pagination, NoteComment, CommentAuthor } from '../../types';
import { BackendNote, BackendComment, BackendUser } from '../../services/api';
import { transformNote } from '../../services/api/mappers/notes.mapper';
import { useInfiniteScroll } from '../../hooks/useInfiniteScroll';
import { usePartners } from '../../hooks/usePartners';
import VirtualizedNotesList from '../common/VirtualizedNotesList';
import { useScrollPersistence, usePageStatePersistence } from '../../contexts/NavigationContext';
import { usePerformance } from '../../contexts/PerformanceContext';
import useWebWorkerProcessing from '../../hooks/useWebWorkerProcessing';
import NoteDetailOverlay from '../common/NoteDetailOverlay';
import DataRegion from '../common/DataRegion';

const transformComment = (c: BackendComment): NoteComment => {
  const author = typeof c.author === 'object' ? (c.author as BackendUser) : undefined;
  const authorId = typeof c.author === 'string' ? c.author : (author?._id || author?.id || '');
  
  const authorObj: CommentAuthor = {
    id: authorId,
    username: author?.username || c.authorName || 'User',
    nickname: author?.nickname || c.authorName || 'User',
    profileImage: author?.profileImage || author?.avatar || c.authorAvatar,
  };

  return {
    id: (c._id || c.id || '') as string,
    content: c.content || '',
    author: authorObj,
    noteId: c.noteId || '',
    createdAt: c.createdAt || new Date(),
    likeCount: c.likeCount,
    likedByMe: typeof c.isLiked === 'boolean' ? c.isLiked : undefined,
    replies: Array.isArray(c.replies) ? c.replies.map((r) => transformComment(r)) : undefined,
  };
};

const Home: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { processData } = useWebWorkerProcessing();
  const [showWelcome, setShowWelcome] = useState(true);
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [viewingUsername, setViewingUsername] = useState<string | null>(null);
  useScrollPersistence('/dashboard');
  const [getPageState] = usePageStatePersistence('home_feed', { searchTerm: '', activeTab: 'all' });
  useEffect(() => {
    const s = getPageState();
    // Placeholder to show using page state; Home currently has no filters
    if (s?.activeTab) {
      // no-op
    }
  }, [getPageState]);

  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Infinite scroll for public feed
  const { count: partnerCount = 0 } = usePartners();
  const { cacheGet, cacheSet } = usePerformance();
  const fetchPublic = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    const cacheKey = `feed_accessible_${cursor || 'first'}_${limit || 10}`;
    try {
      const cached = await cacheGet(cacheKey);
      if (cached && typeof (cached as { data: Note[] }).data !== 'undefined') {
        return cached as { data: Note[]; pagination: Pagination };
      }
    } catch (e) {
      console.warn('Cache fetch failed:', e);
    }

    // Home feed: global public community notes
    const { notes, pagination } = await apiService.getCommunityFeed({ limit, cursor: cursor || undefined });
    const normalized: Note[] = notes.map((n: BackendNote) => {
      const base = transformNote(n);
      // Enrich with comment data and counts not covered by the mapper
      return {
        ...base,
        username: typeof n.author === 'object' ? (n.author as BackendUser).username : undefined,
        likes: base.likeCount ?? 0,
        comments: Array.isArray(n.comments) ? n.comments.map(transformComment) : [],
        shares: 0,
        viewCount: typeof n.viewCount === 'number' ? n.viewCount : 0,
        commentCount: typeof n.commentCount === 'number' ? n.commentCount : (Array.isArray(n.comments) ? n.comments.length : 0),
      };
    });
    // Optionally run lightweight processing in a worker (e.g., sorting/timestamp enrichment)
    let processed = normalized;
    try {
      const result = await processData(normalized);
      if (Array.isArray(result)) processed = result as Note[];
    } catch (e) {
      console.error('Data processing failed:', e);
    }

    const payload = { data: processed, pagination: pagination as Pagination };
    try {
      await cacheSet(cacheKey, payload);
    } catch (e) {
      console.warn('Cache set failed:', e);
    }
    return payload;
  }, [cacheGet, cacheSet, processData]);

  const { data: publicFeed, loading: loadingFeed, loadMoreRef, hasMore, removeItem } = useInfiniteScroll<Note>(fetchPublic, 10, 'home_public');
  
  useEffect(() => {
    // Seed liked set from first page items
    try {
      const initiallyLiked = new Set(
        publicFeed
          .filter((n) => n && n.likedByMe)
          .map((n) => String(n.id))
      );
      if (initiallyLiked.size) setLikedPosts(initiallyLiked);
    } catch (e) {
      console.warn('Initially liked seed failed:', e);
    }
  }, [publicFeed]);

  const handleShare = (_postId: string) => {
    setToastMessage(t('home.postShared'));
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const [activePost, setActivePost] = useState<Note | null>(null);
  const [phase, setPhase] = useState<'closed' | 'enter' | 'active' | 'exit'>('closed');

  const openPost = (post: Note) => {
    setActivePost(post);
    setPhase('enter');
    requestAnimationFrame(() => setPhase('active'));
  };

  const closePost = () => {
    setPhase('exit');
    setTimeout(() => { setPhase('closed'); setActivePost(null); }, 350);
  };

  // Removed early return for full page skeleton to preserve page shell

  return (
    <div className="page-glass-wrapper">
      {/* Welcome Box - Compact Glass Header */}
      {showWelcome && (
        <div className="page-glass-header relative">
          <button
            onClick={() => setShowWelcome(false)}
            className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 text-brown-500 dark:text-white/50 hover:text-brown-700 dark:hover:text-white/80 transition-colors"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>

          <div className="flex items-center justify-between mb-4 pr-12">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-wide text-brown-900 dark:text-white">
                {t('dashboard.welcomeTo')} {user?.nickname}!
              </h1>
              <p className="text-brown-500 dark:text-white/60 mt-1 text-sm">
                {t('dashboard.collaborativeLearning')}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 glass-stats-card">
                <span className="font-bold text-brown-700 dark:text-white">
                  {partnerCount}
                </span>
              <span className="text-sm text-brown-500 dark:text-white/60">{t('nav.partners')}</span>
            </div>
          </div>

          {/* Stats Grid with Glass Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="glass-stats-card text-center">
              <Icon name="book-open" className="h-6 w-6 text-brown-600 dark:text-brown-400 mx-auto mb-2" />
              <div className="text-2xl font-bold text-brown-900 dark:text-white">{Math.floor(user?.studyHours || 0)}</div>
              <div className="text-xs text-brown-500 dark:text-white/50">{t('common.totalHours')}</div>
            </div>
            <div className="glass-stats-card text-center">
              <Icon name="users" className="h-6 w-6 text-brown-600 dark:text-brown-400 mx-auto mb-2" />
              <div className="text-2xl font-bold text-brown-900 dark:text-white">
                {partnerCount}
              </div>
              <div className="text-xs text-brown-500 dark:text-white/50">{t('nav.partners')}</div>
            </div>
            <div className="glass-stats-card text-center">
              <Icon name="lightning" className="h-6 w-6 text-yellow-500 mx-auto mb-2" />
              <div className="text-2xl font-bold text-brown-900 dark:text-white">{user?.streak || 0}</div>
              <div className="text-xs text-brown-500 dark:text-white/50">{t('dashboard.studyStreak')}</div>
            </div>
          </div>
        </div>
      )}

      {/* Feed Header with Glass Filter Bar */}
      <div className="glass-filter-bar justify-between items-center">
        <h2 className="text-lg font-semibold tracking-wide text-brown-900 dark:text-white">{t('home.communityFeed')}</h2>
        <div className="flex items-center gap-2 text-brown-500 dark:text-white/50">
          <Icon name="chart" className="h-4 w-4" />
          <span className="text-sm">{t('home.trending')}</span>
        </div>
      </div>

      {/* Public Feed (virtualized when large) */}
      <DataRegion
        isLoading={loadingFeed}
        hasData={publicFeed.length > 0}
        skeleton={<HomeFeedSkeleton />}
        empty={
          <div className="glass-content-card text-center py-16">
            <Icon name="file-text" className="h-16 w-16 mx-auto text-brown-400 dark:text-white/30 mb-4" />
            <h3 className="text-xl font-semibold text-brown-800 dark:text-white mb-2">{t('home.noPostsYet') || 'No posts yet'}</h3>
            <p className="text-brown-500 dark:text-white/50">{t('home.beTheFirst') || 'Be the first to share something with the community!'}</p>
          </div>
        }
      >
        <div className="space-y-6">
          {publicFeed.length > 50 ? (
            <VirtualizedNotesList
              notes={publicFeed}
              renderRow={(post) => (
                <div key={post.id}>
                  <UnifiedNoteCard
                    note={{ ...post, isLiked: likedPosts.has(post.id) }}
                    onOpenDetail={() => openPost(post)}
                    onViewProfile={(id, handle) => {
                      setViewingProfileId(id || null);
                      setViewingUsername(handle || null);
                    }}
                    onShare={() => handleShare(post.id)}
                    onBookmarkClick={async () => {
                      const wasBookmarked = isBookmarked(post.id);
                      try {
                        if (wasBookmarked) await apiService.unsaveNote(post.id);
                        else await apiService.saveNote(post.id);
                      } catch (e) {
                         console.error('Bookmark toggle failed:', e);
                      }
                      toggleBookmark(post);
                      setToastMessage(wasBookmarked ? 'Removed from bookmarks' : 'Saved to bookmarks');
                      setShowToast(true);
                      setTimeout(() => setShowToast(false), 1200);
                    }}
                    isBookmarked={isBookmarked(post.id)}
                    isOwner={post.userId === user?.id}
                    onDelete={async (id) => {
                      try {
                        await apiService.deleteNote(id);
                        removeItem(n => n.id === id);
                      } catch (e) {
                         console.error('Delete note failed:', e);
                      }
                    }}
                  />
                </div>
              )}
            />
          ) : (
            publicFeed.map((post) => (
              <UnifiedNoteCard
                key={post.id}
                note={{ ...post, isLiked: likedPosts.has(post.id) }}
                onOpenDetail={() => openPost(post)}
                onViewProfile={(userId, username) => {
                  setViewingProfileId(userId || null);
                  setViewingUsername(username || null);
                }}
                onShare={() => handleShare(post.id)}
                onBookmarkClick={async () => {
                  const wasBookmarked = isBookmarked(post.id);
                  try {
                    if (wasBookmarked) {
                      await apiService.unsaveNote(post.id);
                    } else {
                      await apiService.saveNote(post.id);
                    }
                  } catch (e) {
                     console.error('Bookmark toggle failed:', e);
                  }
 
                  let fullComments: NoteComment[] = [];
                  try {
                    const commentsResponse = await apiService.getComments(post.id);
                    fullComments = (commentsResponse as BackendComment[]).map(transformComment);
                  } catch (e) {
                     console.error('Fetch comments failed:', e);
                  }
 
                  toggleBookmark({
                    ...post,
                    comments: (fullComments && Array.isArray(fullComments)) ? fullComments : (post.comments || []),
                  });
 
                  setToastMessage(wasBookmarked ? 'Removed from bookmarks' : 'Saved to bookmarks');
                  setShowToast(true);
                  setTimeout(() => setShowToast(false), 1200);
                }}
                isBookmarked={isBookmarked(post.id)}
                isOwner={post.userId === user?.id}
              />
            ))
          )}
        </div>
      </DataRegion>

      {/* Infinite loader trigger */}
      {(hasMore || loadingFeed) && <div ref={loadMoreRef} className="load-trigger h-1" />}

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed top-4 right-4 bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg z-50 transform transition-all duration-300">
          <div className="flex items-center space-x-2">
            <span className="inline-block h-4 w-4 rounded-full bg-green-500" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Shared Note Detail Overlay */}
      {activePost && phase !== 'closed' && (
        <NoteDetailOverlay
          note={activePost}
          phase={phase}
          onClose={closePost}
          onViewProfile={(id, handle) => {
            setViewingProfileId(id || null);
            setViewingUsername(handle || null);
          }}
          isBookmarked={isBookmarked(activePost.id)}
          onBookmarkToggle={async () => {
            const wasBookmarked = isBookmarked(activePost.id);
            try {
              if (wasBookmarked) await apiService.unsaveNote(activePost.id);
              else await apiService.saveNote(activePost.id);
              toggleBookmark(activePost);
              setToastMessage(wasBookmarked ? 'Removed from bookmarks' : 'Saved to bookmarks');
              setShowToast(true);
              setTimeout(() => setShowToast(false), 1200);
            } catch (error) {
              console.error('Failed to toggle bookmark:', error);
            }
          }}
        />
      )}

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

export default Home;