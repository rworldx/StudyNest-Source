import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiService } from '../../services/api';
import { Note } from '../../types';
import NoteDetailOverlay from '../common/NoteDetailOverlay';
import { PageSkeleton } from '../common/Skeletons';
import Icon from '../ui/Icon';
import { tSafe } from '../../utils/i18nSafe';

const NoteLanding: React.FC = () => {
  const { noteId } = useParams<{ noteId: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const [overlayPhase, setOverlayPhase] = useState<'closed' | 'enter' | 'active' | 'exit'>('closed');
  const [exists, setExists] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  
  const openedRef = useRef(false);

  useEffect(() => {
    const fetchNoteData = async () => {
      if (!noteId) return;
      setLoading(true);
      try {
        let data;
        let publicFlag = false;

        if (user) {
          // Logged in: fetch full note
          const response = await apiService.getNoteById(noteId);
          data = response.note || response.data;
          publicFlag = data?.visibility === 'public';
        } else {
          // Guest: fetch preview
          const response = await apiService.get(`/notes/${noteId}/preview`) as { exists: boolean; note: Record<string, unknown>; isPublic: boolean };
          if (response.exists) {
            data = response.note;
            publicFlag = response.isPublic;
          } else {
            setExists(false);
          }
        }
        
        setIsPublic(publicFlag);

        if (data) {
          // Map to overlay shape
          const d = data as Record<string, unknown>;
          const author = d.author as { nickname?: string; username?: string } | undefined;
          
          const shapedNote = {
            ...d,
            id: (d.id as string) || (d._id as string),
            likes: (d.likeCount as number) || 0,
            comments: [],
            shares: 0,
            commentCount: (d.commentCount as number) || 0,
            userName: author?.nickname || author?.username || 'User',
            timestamp: (d.createdAt as string) || new Date().toISOString(),
            content: (d.content as string) || '',
            visibility: (d.visibility as "public" | "partners" | "only_me" | "specific" | string) || 'public'
          } as unknown as Note;
          setNote(shapedNote);
          
          if (!openedRef.current && (user || publicFlag)) {
            setIsOverlayOpen(true);
            setOverlayPhase('active');
            openedRef.current = true;
          }
        }
      } catch (err: unknown) {
        const error = err as { status?: number };
        console.error('Note fetch error:', error);
        if (error?.status === 403 || error?.status === 401) {
          setIsPublic(false);
        } else {
          setExists(false);
        }
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchNoteData();
    }
  }, [noteId, user, authLoading]);

  const handleClose = () => {
    setOverlayPhase('exit');
    setTimeout(() => {
      setIsOverlayOpen(false);
      setOverlayPhase('closed');
      if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate('/dashboard?tab=notes');
      }
    }, 300);
  };

  const handleLogin = () => {
    const returnTo = encodeURIComponent(`/notes/${noteId}`);
    navigate(`/login?returnTo=${returnTo}`);
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-[#0f1113] flex items-center justify-center p-8">
        <div className="w-full max-w-lg">
          <PageSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (!exists) {
    return (
      <div className="min-h-screen bg-[var(--surface)] flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
          <Icon name="x" className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2">
          {tSafe(t, 'deeplink.notFound', 'Not Found')}
        </h1>
        <p className="text-[var(--text-secondary)] mb-8 max-w-md">
          {tSafe(t, 'deeplink.noteNotFoundDesc', 'This note is no longer available or was deleted.')}
        </p>
        <button 
          onClick={() => navigate('/dashboard')}
          className="px-6 py-3 bg-brown-600 hover:bg-brown-500 text-white rounded-xl font-medium transition-colors"
        >
          {tSafe(t, 'common.backToDashboard', 'Back to Dashboard')}
        </button>
      </div>
    );
  }

  if (!user && !isPublic) {
    return (
      <div className="min-h-screen bg-[#0f1113] relative overflow-hidden flex flex-col items-center justify-center p-8 text-center">
        {/* Animated background elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-brown-500/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/10 rounded-full blur-[120px] animate-pulse" />
        
        <div className="relative z-10 max-w-sm w-full glass-card p-10 rounded-[2.5rem] border border-white/5 shadow-2xl">
          <div className="w-20 h-20 bg-gradient-to-br from-amber-500/20 to-brown-500/20 rounded-3xl flex items-center justify-center mb-8 mx-auto rotate-12 ring-1 ring-white/10 shadow-lg">
            <Icon name="lock" className="w-10 h-10 text-amber-500" />
          </div>
          <h1 className="text-3xl font-black text-white mb-3 tracking-tight">
            {tSafe(t, 'deeplink.loginToContinue', 'Login required')}
          </h1>
          <p className="text-gray-400 mb-10 text-sm leading-relaxed">
            {tSafe(t, 'deeplink.privateNoteDesc', 'This note is protected. Log in to your StudyNest account to view these community resources.')}
          </p>
          
          <button 
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-gradient-brown text-white rounded-2xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-xl shadow-brown-900/40"
          >
            <Icon name="bolt" className="w-5 h-5" />
            {tSafe(t, 'auth.login', 'Login')}
          </button>
          
          <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-500 font-bold uppercase tracking-widest">
            <div className="h-px w-8 bg-white/5" />
            <span>StudyNest Community</span>
            <div className="h-px w-8 bg-white/5" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <div className="fixed inset-0 bg-gradient-to-br from-brown-500/10 via-transparent to-indigo-500/10 pointer-events-none" />
      
      {isOverlayOpen && note && (
        <NoteDetailOverlay 
          note={note}
          phase={overlayPhase}
          onClose={handleClose}
          isBookmarked={false} 
          onBookmarkToggle={() => {}}
        />
      )}
    </div>
  );
};

export default NoteLanding;
