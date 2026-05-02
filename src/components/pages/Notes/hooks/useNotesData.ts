import { useState, useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useInfiniteScroll } from '../../../../hooks/useInfiniteScroll';
import { useOptimizedSearch } from '../../../../utils/componentUtils';
import { useScrollPersistence, usePageStatePersistence, useElementScrollPersistence } from '../../../../contexts/NavigationContext';
import usePagePerformance from '../../../../hooks/usePagePerformance';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import { apiService } from '../../../../services/api';
import { dataService } from '../../../../services/dataService';
import { socketService } from '../../../../services/socketService';
import { toggleBookmark, isBookmarked, type BookmarkedNote } from '../../../../utils/bookmarks';
import { Note, NoteComment, NoteAuthor } from '../../../../types';
import { ExtendedNote } from '../types';

export function useNotesData() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const { trackAction, getCachedData } = usePagePerformance('notes');
  const { checkRestriction, isLimited } = useRestrictedAction();

  // UI state
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [viewingUsername, setViewingUsername] = useState<string | null>(null);

  // Feed state
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'my-notes' | 'partners-notes'>('all');
  const [activeNote, setActiveNote] = useState<ExtendedNote | null>(null);
  const [panelPhase, setPanelPhase] = useState<'closed' | 'enter' | 'active' | 'exit'>('closed');

  // Scroll & page state persistence
  useScrollPersistence(`/notes/${activeTab}`);
  const [getNotesState, setNotesState] = usePageStatePersistence('notes_feed', { searchTerm: '', activeTab: 'all' });

  useEffect(() => {
    const s = getNotesState();
    if (s?.searchTerm) setSearchTerm(s.searchTerm);
    if (s?.activeTab) setActiveTab(s.activeTab as 'all' | 'my-notes' | 'partners-notes');
  }, [getNotesState]);

  useEffect(() => {
    setNotesState({ searchTerm, activeTab });
  }, [searchTerm, activeTab, setNotesState]);

  // Map frontend tab to backend query type
  const backendType = activeTab === 'my-notes' ? 'my' : activeTab === 'partners-notes' ? 'partner-notes' : 'accessible';

  const fetchNotes = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    const key = `${backendType}_${cursor || 'first'}_${limit || 20}`;
    const result = await getCachedData(key, async () => (await dataService.getNotes(1, limit || 20, cursor || undefined, backendType as 'accessible' | 'my' | 'partner-notes')));
    const mapped = result.notes.map((note: Note) => {
      const rawLikes = (note as unknown as { _likes?: Array<{ user: string }> })._likes;
      const likeCount = typeof note.likeCount === 'number' ? note.likeCount : (rawLikes ? rawLikes.length : 0);
      const isLikedServer = typeof note.likedByMe === 'boolean' ? note.likedByMe : undefined;
      const isLiked = typeof isLikedServer === 'boolean'
        ? isLikedServer
        : (rawLikes ? rawLikes.some(l => String(l.user) === String(user?.id)) : false);
      const viewCount = typeof note.viewCount === 'number'
        ? note.viewCount
        : (Array.isArray((note as unknown as { views?: unknown[] }).views) ? (note as unknown as { views: unknown[] }).views.length : 0);
      return {
        ...note,
        username: (note.author as NoteAuthor)?.username || note.username,
        likes: likeCount,
        comments: (note.comments || []) as unknown as NoteComment[],
        shares: Number(note.shares || 0),
        isLiked,
        viewCount,
        commentCount: typeof note.commentCount === 'number' ? note.commentCount : (note.comments || []).length,
      } as ExtendedNote;
    });
    return { data: mapped, pagination: { hasMore: result.hasMore, nextCursor: result.cursor } };
  }, [backendType, getCachedData, user?.id]);

  const { data: notes, loading, hasMore, loadMoreRef, reset, prepend, updateItem, removeItem } = useInfiniteScroll<ExtendedNote>(fetchNotes as ({ cursor, limit }: { cursor?: string | null | undefined; limit?: number | undefined; }) => Promise<{ data: ExtendedNote[]; pagination: { hasMore: boolean; nextCursor: string | null | undefined; }; }>, 20, backendType);
  const error = undefined;
  const refresh = useCallback(() => { reset(); }, [reset]);

  // Background sync every 60s
  useEffect(() => {
    const interval = setInterval(() => { refresh(); }, 60000);
    return () => clearInterval(interval);
  }, [refresh]);

  // Ref to always have latest notes for socket listeners without re-registering
  const notesRef = useRef<ExtendedNote[]>(notes);
  useEffect(() => { notesRef.current = notes; }, [notes]);

  // Realtime notes & comments listeners
  useEffect(() => {
    const handleNewNote = (rawNote: Note & { clientGeneratedId?: string; _id?: string }) => {
      if (!rawNote) return;
      const incomingClientGeneratedId = rawNote.clientGeneratedId;
      if (incomingClientGeneratedId) {
        const existingNote = notesRef.current.find(n => n.clientGeneratedId === incomingClientGeneratedId);
        if (existingNote) {
          if (existingNote.status === 'posted') return;
          updateItem(
            n => n.clientGeneratedId === incomingClientGeneratedId,
            () => ({
              ...existingNote,
              ...rawNote,
              id: rawNote._id || rawNote.id,
              username: (rawNote.author as NoteAuthor)?.username || rawNote.username || 'Unknown',
              status: 'posted',
              likes: rawNote.likeCount || 0,
              comments: Array.isArray(rawNote.comments) ? rawNote.comments : [],
              timestamp: rawNote.createdAt || rawNote.publishedAt || new Date().toISOString()
            } as ExtendedNote)
          );
          return;
        }
      }
      const authorObj = rawNote.author as NoteAuthor | undefined;
      const authorId = String(authorObj?._id || rawNote.author);
      if (activeTab === 'my-notes' && authorId !== String(user?.id)) return;
      if (activeTab === 'partners-notes' && authorId === String(user?.id)) return;
      const newNote: ExtendedNote = {
        ...rawNote,
        id: rawNote._id || rawNote.id,
        username: (rawNote.author as NoteAuthor)?.username || rawNote.username || 'Unknown',
        likes: rawNote.likeCount || 0,
        comments: Array.isArray(rawNote.comments) ? rawNote.comments : [],
        commentCount: typeof rawNote.commentCount === 'number' ? rawNote.commentCount : (Array.isArray(rawNote.comments) ? rawNote.comments.length : 0),
        shares: rawNote.shares || 0,
        isLiked: false,
        viewCount: typeof rawNote.viewCount === 'number' ? rawNote.viewCount : 0,
        timestamp: rawNote.createdAt || rawNote.publishedAt || new Date().toISOString()
      } as ExtendedNote;
      prepend(newNote);
    };

    const handleNoteUpdated = (rawNote: Note & { _id?: string }) => {
      if (!rawNote) return;
      updateItem(n => n.id === rawNote._id || n.id === rawNote.id, prev => ({
        ...prev,
        ...rawNote,
        username: (rawNote.author as NoteAuthor)?.username || prev.username
      }));
    };

    const handleNoteDeleted = (data: { noteId: string }) => {
      if (!data?.noteId) return;
      removeItem(n => n.id === data.noteId);
    };

    const handleNoteLiked = (data: { noteId: string; newLikeCount: number; likedBy: string }) => {
      if (!data?.noteId) return;
      updateItem(n => n.id === data.noteId, prev => {
        const isMyLike = String(user?.id) === String(data.likedBy);
        return { ...prev, likes: data.newLikeCount, isLiked: isMyLike ? true : prev.isLiked };
      });
    };

    const handleNewComment = ({ noteId }: { noteId: string }) => {
      updateItem(n => n.id === noteId, prev => ({
        ...prev,
        commentCount: (typeof prev.commentCount === 'number' ? prev.commentCount : (prev.comments?.length || 0)) + 1
      }));
      if (activeNoteRef.current && activeNoteRef.current.id === noteId) {
        setActiveNote(prev => (prev ? { ...prev } : prev));
      }
    };

    socketService.on('new_note', handleNewNote);
    socketService.on('note_updated', handleNoteUpdated);
    socketService.on('note_deleted', handleNoteDeleted);
    socketService.on('note_liked', handleNoteLiked);
    socketService.on('new_comment', handleNewComment);
    return () => {
      socketService.off('new_note', handleNewNote);
      socketService.off('note_updated', handleNoteUpdated);
      socketService.off('note_deleted', handleNoteDeleted);
      socketService.off('note_liked', handleNoteLiked);
      socketService.off('new_comment', handleNewComment);
    };
  }, [activeTab, user?.id, prepend, updateItem, removeItem, setActiveNote]);

  const activeNoteRef = useRef<ExtendedNote | null>(null);
  useEffect(() => { activeNoteRef.current = activeNote; }, [activeNote]);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const openNote = useCallback((note: ExtendedNote) => {
    setActiveNote(note);
    setPanelPhase('enter');
    requestAnimationFrame(() => setPanelPhase('active'));
  }, [setActiveNote]);

  const closePanel = useCallback(() => {
    setPanelPhase('exit');
    setTimeout(() => {
      setPanelPhase('closed');
      setActiveNote(null);
    }, 300);
  }, [setActiveNote]);

  useElementScrollPersistence(overlayRef as React.RefObject<HTMLDivElement>, 'notes_detail_comments');

  // Handle Note ID from URL
  useEffect(() => {
    const noteId = searchParams.get('noteId');
    if (!noteId) return;
    if (activeNote?.id === noteId) return;
    const existing = notesRef.current.find(n => n.id === noteId);
    if (existing) {
      setActiveNote(existing);
    } else {
      apiService.getNote(noteId).then(note => {
        if (!note) return;
        const auth = typeof note.author === 'object' ? note.author : null;
        setActiveNote({
          ...note,
          id: note._id || note.id,
          userName: auth?.nickname || auth?.username || 'User',
          userAvatar: auth?.profileImage || auth?.avatar || '',
          likes: note.likeCount || 0,
          comments: Array.isArray(note.comments) ? note.comments : [],
          commentCount: typeof note.commentCount === 'number' ? note.commentCount : (Array.isArray(note.comments) ? note.comments.length : 0),
          shares: note.shares || 0,
          timestamp: note.createdAt || new Date().toISOString(),
          isViewed: true,
          visibility: (note.visibility === 'private' ? 'specific' : note.visibility as 'public' | 'partners' | 'only_me' | 'specific') || 'public'
        } as ExtendedNote);
      }).catch(err => {
        console.error('Failed to fetch note from URL:', err);
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('noteId');
        setSearchParams(newParams, { replace: true });
      });
    }
  }, [searchParams, activeNote?.id, setSearchParams, setActiveNote]);

  // Global deletion listener
  useEffect(() => {
    const handleGlobalDelete = (e: Event) => {
      const noteId = (e as CustomEvent<{ noteId: string }>).detail?.noteId;
      if (noteId) {
        removeItem(n => n.id === noteId);
        if (activeNote?.id === noteId) {
          setActiveNote(null);
          const newParams = new URLSearchParams(searchParams);
          newParams.delete('noteId');
          setSearchParams(newParams, { replace: true });
        }
      }
    };
    window.addEventListener('studynest:note-deleted', handleGlobalDelete);
    return () => window.removeEventListener('studynest:note-deleted', handleGlobalDelete);
  }, [removeItem, activeNote?.id, searchParams, setSearchParams, setActiveNote]);

  const searchedNotes = useOptimizedSearch(notes, searchTerm, ['content', 'userName'], { fuzzyMatch: true });

  // Handle note interactions (like, comment, share)
  const handleNoteInteraction = useCallback(async (noteId: string, action: 'like' | 'comment' | 'share') => {
    const normalizedAction = action === 'share' ? 'share' : action;
    if (!checkRestriction(normalizedAction)) return;
    try {
      if (action === 'like') {
        const currentNotes = notesRef.current;
        const noteIndex = currentNotes.findIndex(n => n.id === noteId);
        if (noteIndex !== -1) {
          const note = currentNotes[noteIndex];
          if (note.isLiked) { console.log('Note already liked'); return; }
          notes[noteIndex] = { ...note, isLiked: true, likes: (note.likes || 0) + 1 };
        }
        const result = await apiService.likeNote(noteId);
        if (noteIndex !== -1) {
          notes[noteIndex] = { ...notes[noteIndex], isLiked: result.liked, likes: result.likeCount };
        }
        trackAction('like_note');
        refresh();
      }
      if (action === 'comment') trackAction('comment_note');
      if (action === 'share') trackAction('share_note');
    } catch (error) {
      console.error(`Failed to ${action} note:`, error);
      refresh();
    }
  }, [checkRestriction, notes, refresh, trackAction]);

  const showBookmarkToast = useCallback((wasBookmarked: boolean) => {
    setToastMessage(wasBookmarked ? 'Removed from bookmarks' : 'Saved to bookmarks');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 1200);
  }, []);

  return {
    user, t, isLimited, checkRestriction, trackAction,
    // Feed
    notes, loading, error, hasMore, loadMoreRef, searchedNotes,
    searchTerm, setSearchTerm, activeTab, setActiveTab,
    refresh, prepend, updateItem, handleNoteInteraction,
    // Detail overlay
    activeNote, panelPhase, openNote, closePanel,
    // Profile slide-over
    viewingProfileId, setViewingProfileId, viewingUsername, setViewingUsername,
    // Toast
    showToast, toastMessage, showBookmarkToast,
    // Bookmark utils
    isBookmarked, toggleBookmark: toggleBookmark as (note: BookmarkedNote) => void,
  };
}
