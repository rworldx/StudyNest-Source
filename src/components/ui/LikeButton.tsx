import React, { useState, useEffect } from 'react';
import Icon from './Icon';
import { apiService } from '../../services/api';
import { useRestrictedAction } from '../../hooks/useRestrictedAction';

interface LikeButtonProps {
  noteId: string;
  initialLiked?: boolean;
  initialCount?: number;
  onAfterToggle?: (state: { liked: boolean; likeCount: number }) => void | Promise<void>;
  className?: string;
}

const LikeButton: React.FC<LikeButtonProps> = ({ noteId, initialLiked = false, initialCount = 0, onAfterToggle, className }) => {
  const [isLiked, setIsLiked] = useState<boolean>(initialLiked);
  const [count, setCount] = useState<number>(initialCount);
  const [animating, setAnimating] = useState<boolean>(false);

  useEffect(() => {
    setIsLiked(initialLiked);
  }, [initialLiked]);

  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  const { checkRestriction } = useRestrictedAction();

  const handleToggle = async () => {
    if (!checkRestriction('likeNotes')) return;

    setAnimating(true);
    const prevLiked = isLiked;
    const prevCount = count;
    // Optimistic update
    setIsLiked(!prevLiked);
    setCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);

    try {
      // Background API call
      const result = await apiService.likeNote(noteId);
      // Reconcile with server response if differs
      if (typeof result.liked === 'boolean') setIsLiked(result.liked);
      if (typeof result.likeCount === 'number') setCount(result.likeCount);
      if (onAfterToggle) await onAfterToggle({ liked: result.liked, likeCount: result.likeCount });
    } catch (_e) {
      // Revert on error
      setIsLiked(prevLiked);
      setCount(prevCount);
    } finally {
      setTimeout(() => setAnimating(false), 300);
    }
  };

  return (
    <button
      onClick={handleToggle}
      className={`x-action-btn ${isLiked ? 'liked' : ''} ${className || ''} ${animating ? 'like-anim' : ''}`}
      aria-label={isLiked ? 'Unlike' : 'Like'}
    >
      <span className="hover-bg" />
      <Icon name={isLiked ? 'heart-filled' : 'heart'} className="action-icon h-5 w-5" />
      <span className="action-count">{count}</span>
    </button>
  );
};

export default LikeButton;


