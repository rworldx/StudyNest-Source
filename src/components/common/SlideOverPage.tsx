import React, { useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../ui/Icon';

export type SlideOverPhase = 'closed' | 'enter' | 'active' | 'exit';

// Global counter for active slide-overs
let activeSlideOversCount = 0;

// Save/restore scroll position using sessionStorage for persistence
const saveScrollPosition = () => {
  const scrollY = window.scrollY;
  sessionStorage.setItem('slideOverScrollPosition', String(scrollY));
  return scrollY;
};

const restoreScrollPosition = () => {
  const saved = sessionStorage.getItem('slideOverScrollPosition');
  if (saved) {
    const position = parseInt(saved, 10);
    sessionStorage.removeItem('slideOverScrollPosition');
    requestAnimationFrame(() => {
      window.scrollTo({ top: position, behavior: 'instant' as ScrollBehavior });
    });
  }
};

interface SlideOverPageProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  showBackButton?: boolean;
  className?: string;
}

/**
 * SlideOverPage - Instagram/Twitter-style slide-over navigation
 * 
 * Features:
 * - Slides in from right to left
 * - Slides out from left to right on back
 * - Preserves scroll position of parent feed
 * - Works with browser back button
 * - Smooth animations
 */
export const SlideOverPage: React.FC<SlideOverPageProps> = ({
  isOpen,
  onClose,
  children,
  title,
  showBackButton = true,
  className = '',
}) => {
  const [phase, setPhase] = React.useState<SlideOverPhase>('closed');
  const containerRef = useRef<HTMLDivElement>(null);
  const hasAddedHistoryRef = useRef(false);

  // Handle opening/closing animations
  useEffect(() => {
    if (isOpen && phase === 'closed') {
      // Save scroll position only when opening the FIRST slide-over
      if (activeSlideOversCount === 0) {
        saveScrollPosition();
      }
      activeSlideOversCount++;
      
      setPhase('enter');
      requestAnimationFrame(() => setPhase('active'));
    } else if (!isOpen && phase !== 'closed') {
      setPhase('exit');
      setTimeout(() => {
        setPhase('closed');
        
        // Decrease counter
        activeSlideOversCount--;
        
        // Only restore scroll when ALL slide-overs are closed
        if (activeSlideOversCount === 0) {
          restoreScrollPosition();
        }
      }, 350);
    }
  }, [isOpen, phase]);

  // Store onClose in a ref to avoid recreating the effect
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Track previous isOpen state to detect changes - start with false
  const prevIsOpenRef = useRef(false);
  
  // Handle browser history
  useEffect(() => {
    // If currently open and we haven't added history yet, push state
    if (isOpen && !hasAddedHistoryRef.current) {
      window.history.pushState({ slideOver: true }, '');
      hasAddedHistoryRef.current = true;
    }
    
    // If currently closed and we had added history, reset the flag
    if (!isOpen && hasAddedHistoryRef.current) {
      hasAddedHistoryRef.current = false;
    }
    
    // Update previous state for next render
    prevIsOpenRef.current = isOpen;
  }, [isOpen]);

  // Set up popstate listener once on component mount, keep it alive
  useEffect(() => {
    const handlePopState = () => {
      // Only handle if we added the history state
      if (hasAddedHistoryRef.current) {
        hasAddedHistoryRef.current = false;
        onCloseRef.current();
      }
    };
    
    window.addEventListener('popstate', handlePopState);
    
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []); // Empty deps - runs once on mount, cleanup on unmount

  // Handle manual close (when clicking the back button in UI)
  const handleManualClose = useCallback(() => {
    // If we added a history state, remove it by going back
    // The popstate handler will clean up and call onClose()
    if (hasAddedHistoryRef.current) {
      window.history.back();
    } else {
      // Fallback: just close directly
      onClose();
    }
  }, [onClose]);

  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'active') {
        handleManualClose();
      }
    };
    
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [phase, handleManualClose]);

  if (phase === 'closed') return null;

  const panelClass = `fixed inset-0 z-[60] ${
    phase === 'enter' ? 'swipe-left-enter' : ''
  } ${
    phase === 'active' ? 'swipe-left-enter-active' : ''
  } ${
    phase === 'exit' ? 'swipe-right-exit-active' : ''
  }`;

  const backdropClass = `absolute inset-0 bg-black/40 ${
    phase === 'enter' ? 'backdrop-fade-enter' : ''
  } ${
    phase === 'active' ? 'backdrop-fade-enter-active' : ''
  } ${
    phase === 'exit' ? 'backdrop-fade-exit-active' : ''
  }`;

  return createPortal(
    <div className="fullscreen-overlay z-[70]">
      {/* Backdrop */}
      <div className={backdropClass} onClick={handleManualClose} />
      
      {/* Slide-over panel */}
      <div className={panelClass}>
        <div className="h-full w-full shadow-2xl relative">
          <div 
            ref={containerRef}
            className={`relative h-full overflow-y-auto ${className}`}
          >
            {/* Header with back button */}
            {showBackButton && (
              <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-brown-400 dark:border-brown-700 bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800">
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleManualClose}
                    className="p-2 hover:bg-brown-100 dark:hover:bg-brown-700 rounded-full transition-colors"
                    aria-label="Go back"
                  >
                    <Icon name="chevron-left" className="h-5 w-5" style={{ color: 'var(--text-primary)' }} />
                  </button>
                  {title && (
                    <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {title}
                    </h2>
                  )}
                </div>
              </div>
            )}
            
            {/* Content */}
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SlideOverPage;

