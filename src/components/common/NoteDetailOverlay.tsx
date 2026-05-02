import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../ui/Icon';
import UnifiedNoteCard from './UnifiedNoteCard';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Note, NoteComment } from '../../types';
import { useRestrictedAction } from '../../hooks/useRestrictedAction';
import { useKeyboardInset } from '../../hooks/useKeyboardInset';
import { AutoGrowTextarea } from '../ui/AutoGrowTextarea';
import { onEnterToSend } from '../../utils/keyboard';
import ExpandableText from '../ui/ExpandableText';
import UniversalShareModal from './UniversalShareModal';
import { useNoteComments } from './hooks/useNoteComments';

interface NoteDetailOverlayProps {
    note: Note & { likes?: number; comments?: NoteComment[]; shares?: number; commentCount?: number; isLiked?: boolean };
    phase: 'closed' | 'enter' | 'active' | 'exit';
    onClose: () => void;
    onViewProfile?: (userId?: string, username?: string) => void;
    isBookmarked?: boolean;
    onBookmarkToggle?: () => void;
}

/* ──────────────────────────────────────────────
   Comment skeleton shown while loading
   ────────────────────────────────────────────── */
const CommentSkeleton: React.FC = () => (
    <div className="flex items-start gap-3 animate-pulse py-4">
        <div className="w-10 h-10 rounded-full bg-white/10 flex-shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
            <div className="flex items-center gap-2">
                <div className="h-3.5 w-24 bg-white/10 rounded" />
                <div className="h-3 w-16 bg-white/5 rounded" />
            </div>
            <div className="h-3.5 w-full bg-white/10 rounded" />
            <div className="h-3.5 w-3/4 bg-white/8 rounded" />
            <div className="flex gap-6 mt-2">
                <div className="h-3 w-8 bg-white/5 rounded" />
                <div className="h-3 w-8 bg-white/5 rounded" />
            </div>
        </div>
    </div>
);

const NoteDetailOverlay: React.FC<NoteDetailOverlayProps> = ({
    note: initialNote,
    phase,
    onClose,
    onViewProfile,
    isBookmarked,
    onBookmarkToggle,
}) => {
    const { user } = useAuth();
    const { t } = useLanguage();
    const { isLimited } = useRestrictedAction();
    useKeyboardInset(); // Initialize keyboard listeners and CSS variables

    const {
        comments, isLoading, threadError,
        replyInput, setReplyInput, isPosting,
        replyInputs, setReplyInputs,
        showReplies, setShowReplies,
        localViewCount, fetchComments,
        addComment, replyToComment, likeComment,
    } = useNoteComments({
        noteId: initialNote?.id,
        initialComments: initialNote.comments,
        initialViewCount: initialNote.viewCount || 0,
        phase,
        onClose,
    });

    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    const scrollRef = useRef<HTMLDivElement>(null);
    const composerRef = useRef<HTMLDivElement>(null);

    // ── Block body scroll ────────────────────────
    useEffect(() => {
        if (phase === 'closed') return;
        const originalStyle = window.getComputedStyle(document.body).overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = originalStyle;
        };
    }, [phase]);

    // ── Dynamically measure composer height ──────
    useEffect(() => {
        const el = composerRef.current;
        if (!el || phase === 'closed') return;
        const update = () => {
            const h = el.getBoundingClientRect().height;
            if (h > 0) document.documentElement.style.setProperty('--sn-composer-h', `${h}px`);
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => {
            ro.disconnect();
            document.documentElement.style.removeProperty('--sn-composer-h');
        };
    }, [phase]);

    if (phase === 'closed') return null;

    // ── Render ───────────────────────────────────
    return createPortal(
        <div className="fullscreen-overlay z-[9999]">
            {/* Backdrop */}
            <div
                className={`absolute inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-sm transition-opacity ${phase === 'enter' ? 'backdrop-fade-enter' : ''} ${phase === 'active' ? 'backdrop-fade-enter-active' : ''} ${phase === 'exit' ? 'backdrop-fade-exit-active' : ''}`}
                onClick={onClose}
            />

            {/* Slide-in panel */}
            <div
                className={`fixed inset-0 overflow-hidden ${phase === 'enter' ? 'swipe-left-enter' : ''} ${phase === 'active' ? 'swipe-left-enter-active' : ''} ${phase === 'exit' ? 'swipe-right-exit-active' : ''}`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="h-[100dvh] w-full mx-auto md:w-[min(95vw,760px)] md:h-[min(90vh,900px)] md:mt-[5vh] md:rounded-3xl flex flex-col bg-[var(--surface)] text-[var(--text)] md:ring-1 md:ring-black/10 dark:md:ring-white/10 shadow-2xl overflow-hidden">

                    {/* ═══ HEADER (sticky top) ═══ */}
                    <div className="flex-shrink-0 z-50 flex items-center justify-between px-4 py-3 glass-header border-b border-white/10">
                        <div className="flex items-center gap-3 max-w-2xl mx-auto w-full">
                            <button onClick={onClose} className="w-10 h-10 rounded-full flex items-center justify-center glass-button hover:bg-white/20 transition-colors">
                                <Icon name="chevron-left" className="h-6 w-6" />
                            </button>
                            <div className="h-10 w-[1px] bg-white/10 mx-1" />
                            <div className="flex-1 min-w-0">
                                <h2 className="font-bold text-lg leading-tight truncate" style={{ color: 'var(--detail-text-primary)' }}>
                                    {t('common.thread') || 'Thread'}
                                </h2>
                                <p className="text-xs opacity-60 truncate" style={{ color: 'var(--detail-text-secondary)' }}>
                                    {t('common.noteBy') || 'Note by'} {initialNote.userName}
                                </p>
                            </div>
                            <button
                                onClick={(e) => { e.stopPropagation(); onBookmarkToggle?.(); }}
                                className={`w-10 h-10 rounded-full flex items-center justify-center glass-button flex-shrink-0 ${isBookmarked ? 'text-brown-500' : ''}`}
                            >
                                <Icon name={isBookmarked ? 'bookmark-filled' : 'bookmark'} className="h-5 w-5" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsShareModalOpen(true); }}
                                className="w-10 h-10 rounded-full flex items-center justify-center glass-button flex-shrink-0"
                            >
                                <Icon name="share" className="h-5 w-5" />
                            </button>
                        </div>
                    </div>

                    {/* ═══ SCROLLABLE CONTENT (middle) ═══ */}
                    <div
                        ref={scrollRef}
                        className="flex-1 overflow-y-auto overscroll-contain"
                        style={{ paddingBottom: 'calc(var(--sn-composer-h, 80px) + var(--kb-inset) + 16px)' }}
                    >
                        <div className="max-w-2xl mx-auto px-4 pt-4">

                            {/* ── Note Card ── */}
                            <div className="x-style-card original-note mb-6">
                                <UnifiedNoteCard
                                    note={{
                                        ...initialNote,
                                        comments,
                                        commentCount: Math.max(initialNote.commentCount || 0, comments.length),
                                        viewCount: localViewCount,
                                    }}
                                    onOpenDetail={undefined}
                                    onViewProfile={onViewProfile}
                                    onShare={() => { }}
                                    onBookmarkClick={onBookmarkToggle}
                                    isBookmarked={isBookmarked}
                                />
                            </div>

                            {/* ── Divider ── */}
                            <div className="flex items-center gap-3 mb-4 px-1">
                                <div className="flex-1 h-px bg-white/10" />
                                <span className="text-xs font-medium opacity-50" style={{ color: 'var(--detail-text-secondary)' }}>
                                    {comments.length > 0 ? `${comments.length} ${comments.length === 1 ? (t('common.reply') || 'reply') : (t('common.replies') || 'replies')}` : (t('common.replies') || 'Replies')}
                                </span>
                                <div className="flex-1 h-px bg-white/10" />
                            </div>

                            {/* ── Comments section: loading / error / empty / list ── */}
                            <div className="space-y-0 min-h-[200px]">
                                {isLoading ? (
                                    /* ── LOADING SKELETON ── */
                                    <div className="divide-y divide-white/5">
                                        <CommentSkeleton />
                                        <CommentSkeleton />
                                        <CommentSkeleton />
                                    </div>
                                ) : threadError ? (
                                    /* ── ERROR STATE ── */
                                    <div className="flex flex-col items-center py-16 gap-4">
                                        <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center">
                                            <Icon name="shield" className="h-7 w-7 text-red-400" />
                                        </div>
                                        <p className="text-sm text-center opacity-70 max-w-[260px]" style={{ color: 'var(--detail-text-secondary)' }}>
                                            {threadError}
                                        </p>
                                        <button
                                            onClick={fetchComments}
                                            className="px-5 py-2 rounded-full bg-brown-600 hover:bg-brown-700 text-white text-sm font-semibold transition-colors"
                                        >
                                            {t('common.retry') || 'Retry'}
                                        </button>
                                    </div>
                                ) : comments.length === 0 ? (
                                    /* ── EMPTY STATE ── */
                                    <div className="text-center py-16">
                                        <Icon name="message" className="h-12 w-12 mx-auto mb-3 opacity-30" />
                                        <p className="opacity-40" style={{ color: 'var(--detail-text-secondary)' }}>
                                            {t('notes.noRepliesYet') || 'No replies yet. Be the first to share your thoughts!'}
                                        </p>
                                    </div>
                                ) : (
                                    /* ── COMMENT LIST ── */
                                    comments.map((c, idx) => {
                                        const author = c.author;
                                        const authorName = author.nickname || author.username || 'User';
                                        const authorId = author.id || author._id;
                                        const hasNext = idx < comments.length - 1;

                                        return (
                                            <div key={c.id} className="x-comment-item group">
                                                <div className="flex items-stretch gap-3">
                                                    {/* Avatar + thread line */}
                                                    <div className="flex flex-col items-center">
                                                        <button
                                                            className="w-10 h-10 bg-gradient-to-br from-brown-400 to-brown-600 rounded-full flex items-center justify-center text-white font-semibold text-sm overflow-hidden z-10 hover:ring-2 hover:ring-brown-500/50 transition-all flex-shrink-0"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (onViewProfile && authorId) onViewProfile(authorId);
                                                            }}
                                                        >
                                                            {author?.profileImage ? (
                                                                <img 
                                                                  loading="lazy" 
                                                                  src={author.profileImage} 
                                                                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                                                                  alt={authorName} 
                                                                  className="w-full h-full object-cover" 
                                                                />
                                                            ) : (
                                                                authorName?.[0]?.toUpperCase() || 'U'
                                                            )}
                                                        </button>
                                                        {hasNext && <div className="thread-line-segment flex-1 w-0.5 bg-white/10 my-1 group-hover:bg-white/20 transition-colors" />}
                                                    </div>

                                                    {/* Comment body */}
                                                    <div className="flex-1 pb-6 min-w-0">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-1 flex-wrap min-w-0">
                                                                <span className="font-bold text-[15px] hover:underline cursor-pointer truncate" style={{ color: 'var(--detail-text-primary)' }}>{authorName}</span>
                                                                {author.username && (
                                                                    <span className="text-sm opacity-50 truncate" style={{ color: 'var(--detail-text-secondary)' }}>@{author.username}</span>
                                                                )}
                                                                <span className="text-xs opacity-40 flex-shrink-0" style={{ color: 'var(--detail-text-secondary)' }}>· {new Date(c.createdAt).toLocaleDateString()}</span>
                                                            </div>
                                                            <button className="p-2 opacity-0 group-hover:opacity-100 hover:bg-white/5 rounded-full transition-all flex-shrink-0">
                                                                <Icon name="ellipsis-h" className="h-4 w-4 opacity-50" />
                                                            </button>
                                                        </div>

                                                        <div className="mt-1">
                                                            <ExpandableText text={c.content} clampLines={12} className="text-[16px] leading-relaxed" />
                                                        </div>

                                                        {/* Actions */}
                                                        <div className="comment-actions mt-3 flex items-center gap-8 pl-0">
                                                            <button
                                                                onClick={() => likeComment(c.id)}
                                                                className={`flex items-center gap-2 group/action hover:text-red-500 transition-colors ${c.likedByMe ? 'text-red-500' : 'opacity-60'}`}
                                                            >
                                                                <div className="p-2 -m-2 rounded-full group-hover/action:bg-red-500/10 transition-colors">
                                                                    <Icon name={c.likedByMe ? 'heart-filled' : 'heart'} className="h-[18px] w-[18px]" />
                                                                </div>
                                                                <span className="text-xs font-semibold">{c.likeCount || 0}</span>
                                                            </button>

                                                            <button
                                                                onClick={() => setShowReplies(s => ({ ...s, [c.id]: !s[c.id] }))}
                                                                className="flex items-center gap-2 group/action hover:text-blue-500 transition-colors opacity-60"
                                                            >
                                                                <div className="p-2 -m-2 rounded-full group-hover/action:bg-blue-500/10 transition-colors">
                                                                    <Icon name="message" className="h-[18px] w-[18px]" />
                                                                </div>
                                                                <span className="text-xs font-semibold">{c.replies?.length || 0}</span>
                                                            </button>

                                                            <button 
                                                                onClick={() => {
                                                                    setIsShareModalOpen(true);
                                                                    // Update modal data for the specific comment if needed, 
                                                                    // or just share the parent note for now.
                                                                }}
                                                                className="flex items-center gap-2 group/action hover:text-green-500 transition-colors opacity-60"
                                                            >
                                                                <div className="p-2 -m-2 rounded-full group-hover/action:bg-green-500/10 transition-colors">
                                                                    <Icon name="share" className="h-[18px] w-[18px]" />
                                                                </div>
                                                            </button>
                                                        </div>

                                                        {/* ── Nested replies (1-level only) ── */}
                                                        {showReplies[c.id] && (
                                                            <div className="mt-4 pl-4 border-l-2 border-white/5 space-y-4">
                                                                {(c.replies || []).map((r) => (
                                                                    <div key={r.id} className="flex items-start gap-3">
                                                                        <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-silver flex-shrink-0 flex items-center justify-center text-white text-xs font-bold">
                                                                            {r.author?.profileImage ? (
                                                                              <img 
                                                                                src={r.author.profileImage} 
                                                                                onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                                                                                className="w-full h-full object-cover" 
                                                                                alt="" 
                                                                              />
                                                                            ) : (r.author?.nickname?.[0]?.toUpperCase() || 'U')}
                                                                        </div>
                                                                        <div className="flex-1 min-w-0">
                                                                            <div className="flex items-center gap-1">
                                                                                <span className="font-bold text-sm" style={{ color: 'var(--detail-text-primary)' }}>{r.author?.nickname || 'User'}</span>
                                                                                <span className="text-xs opacity-40">· {new Date(r.createdAt).toLocaleDateString()}</span>
                                                                            </div>
                                                                            <div className="mt-0.5">
                                                                                <ExpandableText text={r.content} clampLines={12} className="text-sm" />
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}

                                                                {/* Reply input for this comment */}
                                                                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-white/5">
                                                                    <div className="flex-1 min-w-0">
                                                                        {isLimited && (
                                                                            <p className="text-[10px] text-orange-600 dark:text-orange-400 mb-1 px-1 font-medium animate-pulse">
                                                                                {t('banner.verifyRestricted') || 'Account Limited — Verify email to reply'}
                                                                            </p>
                                                                        )}
                                                                        <AutoGrowTextarea
                                                                            value={replyInputs[c.id] || ''}
                                                                            onValueChange={(val) => { if (!isLimited) setReplyInputs(prev => ({ ...prev, [c.id]: val })); }}
                                                                            onKeyDown={(e) => onEnterToSend(e, replyInputs[c.id] || '', () => replyToComment(c.id), { blockOnSelection: true })}
                                                                            maxRows={3}
                                                                            maxLines={20}
                                                                            readOnly={isLimited}
                                                                            placeholder={isLimited ? (t('restriction.verifyToType') || 'Verify your email first') : (t('notes.postReply') || 'Post your reply')}
                                                                            className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl px-4 py-2 text-sm transition-all outline-none focus:outline-none focus:ring-0 ring-0 focus:ring-transparent caret-white resize-none"
                                                                            style={{ color: 'var(--detail-text-primary)' }}
                                                                        />
                                                                    </div>
                                                                    <button
                                                                        onClick={() => replyToComment(c.id)}
                                                                        disabled={!replyInputs[c.id]?.trim() || isLimited}
                                                                        className="bg-brown-600 hover:bg-brown-700 disabled:opacity-40 text-white font-bold px-4 py-2 rounded-full text-xs transition-all"
                                                                    >
                                                                        {t('common.reply') || 'Reply'}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ═══ STICKY COMPOSER (bottom) ═══ */}
                    <div
                        ref={composerRef}
                        className="flex-shrink-0 z-50 border-t border-[var(--border)]"
                        style={{
                            background: 'var(--glass-bg, rgba(30,20,15,0.95))',
                            backdropFilter: 'blur(20px)',
                            WebkitBackdropFilter: 'blur(20px)',
                            paddingBottom: 'calc(var(--kb-inset) + 8px)',
                        }}
                    >
                        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
                            {/* User avatar */}
                            <div className="w-9 h-9 rounded-full overflow-hidden bg-gradient-brown flex-shrink-0 flex items-center justify-center text-white font-bold text-sm">
                                {user?.avatar ? (
                                    <img 
                                      src={user.avatar} 
                                      onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                                      className="w-full h-full object-cover" 
                                      alt="Me" 
                                    />
                                ) : (
                                    <span>{user?.username?.[0]?.toUpperCase() || '?'}</span>
                                )}
                            </div>

                            {/* Input */}
                            <div className="flex-1 min-w-0">
                                {isLimited && (
                                    <p className="text-[10px] text-orange-600 dark:text-orange-400 mb-1 px-1 font-medium animate-pulse">
                                        {t('banner.verifyRestricted') || 'Account Limited — Verify email to comment'}
                                    </p>
                                )}
                                <AutoGrowTextarea
                                    value={replyInput}
                                    onValueChange={(val) => { if (!isLimited) setReplyInput(val); }}
                                    onKeyDown={(e) => onEnterToSend(e, replyInput, addComment, { blockOnSelection: true })}
                                    maxRows={5}
                                    maxLines={20}
                                    placeholder={isLimited ? (t('restriction.verifyToType') || 'Verify your email first') : (t('notes.postReply') || 'Post your reply…')}
                                    readOnly={isLimited}
                                    className="w-full bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl px-4 py-2.5 text-[15px] transition-all outline-none focus:outline-none focus:ring-0 ring-0 focus:ring-transparent caret-white disabled:opacity-50 resize-none"
                                    style={{ color: 'var(--detail-text-primary)' }}
                                    dir="auto"
                                />
                            </div>

                            {/* Post button */}
                            <button
                                onClick={addComment}
                                disabled={!replyInput.trim() || isPosting || isLimited}
                                className="bg-brown-600 hover:bg-brown-700 disabled:opacity-40 text-white font-bold px-5 py-2.5 rounded-full text-sm transition-all flex items-center gap-2 flex-shrink-0"
                            >
                                {isPosting ? (
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
                                ) : (
                                    t('common.post') || 'Post'
                                )}
                            </button>
                        </div>
                    </div>

                </div>
            </div>
            
            <UniversalShareModal
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                itemType="note"
                itemData={{
                    id: initialNote.id,
                    title: `Note by ${initialNote.userName}`,
                    contentSnippet: initialNote.content
                }}
            />
        </div>,
        document.body
    );
};

export default NoteDetailOverlay;
