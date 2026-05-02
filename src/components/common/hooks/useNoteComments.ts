import { useState, useRef, useCallback, useEffect } from 'react';
import { apiService } from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useRestrictedAction } from '../../../hooks/useRestrictedAction';
import type { NoteComment } from '../../../types';

interface UseNoteCommentsOptions {
    noteId: string | undefined;
    initialComments?: NoteComment[];
    initialViewCount?: number;
    phase: 'closed' | 'enter' | 'active' | 'exit';
    onClose: () => void;
}

export function useNoteComments({
    noteId,
    initialComments,
    initialViewCount = 0,
    phase,
    onClose,
}: UseNoteCommentsOptions) {
    const { user } = useAuth();
    const { requireVerified } = useRestrictedAction();

    // ── State ────────────────────────────────────
    const [comments, setComments] = useState<NoteComment[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [threadError, setThreadError] = useState<string | null>(null);
    const [replyInput, setReplyInput] = useState('');
    const [isPosting, setIsPosting] = useState(false);
    const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
    const [showReplies, setShowReplies] = useState<Record<string, boolean>>({});
    const [localViewCount, setLocalViewCount] = useState(initialViewCount);
    const hasTrackedView = useRef(false);

    // ── Fetch comments ───────────────────────────
    const fetchComments = useCallback(async () => {
        if (!noteId) return;
        setIsLoading(true);
        setThreadError(null);
        try {
            const list = await apiService.getComments(noteId);
            setComments((Array.isArray(list) ? list : []) as NoteComment[]);
        } catch (error: unknown) {
            console.error('Failed to fetch comments:', error);

            if ((error as { status?: number })?.status === 404) {
                window.dispatchEvent(new CustomEvent('studynest:note-deleted', { detail: { noteId } }));
                onClose();
                return;
            }

            setThreadError((error as Error)?.message || 'Failed to load comments');
            setComments(initialComments || []);
        } finally {
            setIsLoading(false);
        }
    }, [noteId, initialComments, onClose]);

    useEffect(() => {
        if (phase !== 'closed') {
            fetchComments();
        }
    }, [phase, fetchComments]);

    // ── View tracking ────────────────────────────
    useEffect(() => {
        if (phase === 'active' && noteId && !hasTrackedView.current) {
            const timer = setTimeout(() => {
                if (hasTrackedView.current) return;
                hasTrackedView.current = true;

                apiService.viewNote(noteId)
                    .then(res => {
                        if (typeof res.viewCount === 'number') {
                            setLocalViewCount(res.viewCount);
                        }
                    })
                    .catch(() => {
                        hasTrackedView.current = false;
                    });
            }, 2500);
            return () => clearTimeout(timer);
        }
    }, [phase, noteId]);

    // ── Add top-level comment ────────────────────
    const addComment = useCallback(async () => {
        if (!requireVerified('postComments')) return;
        if (!replyInput.trim() || !noteId || isPosting) return;

        const content = replyInput.trim();
        const tempId = `temp_${Date.now()}`;
        const tempComment = {
            id: tempId,
            content,
            author: {
                id: user?.id,
                username: user?.username,
                nickname: user?.nickname || user?.username,
                profileImage: user?.avatar,
            },
            createdAt: new Date().toISOString(),
            replies: [],
            likeCount: 0,
            noteId,
        } as unknown as NoteComment;

        setComments((prev) => [tempComment, ...prev]);
        setReplyInput('');
        setIsPosting(true);

        try {
            const created = await apiService.addComment(noteId, content);
            setComments((prev) => prev.map((c) => (c.id === tempId ? (created as unknown as NoteComment) : c)));
        } catch (error) {
            console.error('Failed to add comment:', error);
            setComments((prev) => prev.filter((c) => c.id !== tempId));
            setReplyInput(content);
        } finally {
            setIsPosting(false);
        }
    }, [requireVerified, replyInput, noteId, isPosting, user]);

    // ── Reply to a comment ───────────────────────
    const replyToComment = useCallback(async (commentId: string) => {
        if (!requireVerified('replyToComments')) return;

        const content = replyInputs[commentId];
        if (!content?.trim()) return;

        const tempId = `temp_reply_${Date.now()}`;
        const tempReply = {
            id: tempId,
            content,
            author: {
                id: user?.id,
                username: user?.username,
                nickname: user?.nickname || user?.username,
                profileImage: user?.avatar,
            },
            createdAt: new Date().toISOString(),
            noteId,
        } as NoteComment;

        setComments((prev) =>
            prev.map((c) =>
                c.id === commentId
                    ? { ...c, replies: [...(c.replies || []), tempReply] }
                    : c
            )
        );
        setReplyInputs((prev) => ({ ...prev, [commentId]: '' }));

        try {
            const created = await apiService.replyToComment(commentId, content);
            setComments((prev) =>
                prev.map((c) =>
                    c.id === commentId
                        ? ({ ...c, replies: (c.replies || []).map((r) => (r.id === tempId ? (created as unknown as NoteComment) : r)) } as NoteComment)
                        : c
                )
            );
        } catch (error) {
            console.error('Failed to reply:', error);
            setComments((prev) =>
                prev.map((c) =>
                    c.id === commentId
                        ? { ...c, replies: (c.replies || []).filter((r: NoteComment) => r.id !== tempId) }
                        : c
                )
            );
            setReplyInputs((prev) => ({ ...prev, [commentId]: content }));
        }
    }, [requireVerified, replyInputs, noteId, user]);

    // ── Like a comment ───────────────────────────
    const likeComment = useCallback(async (commentId: string) => {
        if (!requireVerified('likeComments')) return;

        setComments((prev) => prev.map((c) => {
            if (c.id === commentId) {
                const wasLiked = c.likedByMe;
                return {
                    ...c,
                    likedByMe: !wasLiked,
                    likeCount: (c.likeCount || 0) + (wasLiked ? -1 : 1)
                };
            }
            return c;
        }));

        try {
            const updated = await apiService.likeComment(commentId);
            setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, ...(updated as unknown as NoteComment) } : c)));
        } catch (error) {
            console.error('Failed to like comment:', error);
            setComments((prev) => prev.map((c) => {
                if (c.id === commentId) {
                    const wasLiked = !c.likedByMe;
                    return {
                        ...c,
                        likedByMe: wasLiked,
                        likeCount: (c.likeCount || 0) + (wasLiked ? 1 : -1)
                    };
                }
                return c;
            }));
        }
    }, [requireVerified]);

    return {
        comments,
        isLoading,
        threadError,
        replyInput,
        setReplyInput,
        isPosting,
        replyInputs,
        setReplyInputs,
        showReplies,
        setShowReplies,
        localViewCount,
        fetchComments,
        addComment,
        replyToComment,
        likeComment,
    };
}
