// src/components/meeting/MeetingRoom/components/FullscreenButton.tsx
import React from 'react';
import { FaExpand, FaCompress } from 'react-icons/fa';

interface FullscreenButtonProps {
  className?: string;
}

/**
 * Per-tile fullscreen toggle.
 *
 * Lives in the bottom-right corner of each tile so it doesn't collide with
 * the pin button (top-right) or the name tag (bottom-left). Hidden until
 * the parent `.video-tile` is hovered, then fades in.
 *
 * Targets the closest ancestor with the `video-tile` class — works for both
 * grid mode tiles and the screen-share hero card.
 */
export const FullscreenButton: React.FC<FullscreenButtonProps> = React.memo(({ className = '' }) => {
  const [isFs, setIsFs] = React.useState(false);

  React.useEffect(() => {
    const onChange = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const handleFullscreen = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
      return;
    }
    // Find the nearest tile (.video-tile or any ancestor with the class).
    // Falls back to the immediate parent so the screen-share hero (which is
    // not a `.video-tile`) still works.
    const btn = e.currentTarget as HTMLElement;
    const target =
      (btn.closest('.video-tile') as HTMLElement | null) ??
      (btn.parentElement as HTMLElement | null);
    if (target?.requestFullscreen) {
      target.requestFullscreen().catch(() => {/* user-gesture / permission denied */});
    } else {
      document.documentElement.requestFullscreen?.();
    }
  };

  return (
    <button
      onClick={handleFullscreen}
      className={`absolute bottom-3 right-3 p-2 bg-black/60 hover:bg-black/80 backdrop-blur-sm rounded-lg text-white transition-all z-20 opacity-0 group-hover:opacity-100 focus:opacity-100 ${className}`}
      title={isFs ? 'Exit fullscreen' : 'Fullscreen'}
      aria-label={isFs ? 'Exit fullscreen' : 'Fullscreen'}
    >
      {isFs ? <FaCompress className="w-4 h-4" /> : <FaExpand className="w-4 h-4" />}
    </button>
  );
});

FullscreenButton.displayName = 'FullscreenButton';
