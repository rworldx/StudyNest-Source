import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../ui/Icon';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: string; // e.g., 'max-w-md', 'max-w-2xl'
  showCloseButton?: boolean;
  paddingClass?: string;
}

// Global counter for active modals to handle nested scroll locking safely
let activeModalsCount = 0;

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-md',
  showCloseButton = true,
  paddingClass = 'p-4 sm:p-6 pb-24 sm:pb-8',
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      activeModalsCount++;
      document.body.style.overflow = 'hidden';
      document.body.style.paddingRight = 'var(--scrollbar-width, 0px)';
    } else {
      activeModalsCount--;
      if (activeModalsCount <= 0) {
        activeModalsCount = 0;
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
      }
      // Small delay for exit animations if needed
      const timeout = setTimeout(() => setShouldRender(false), 200);
      return () => clearTimeout(timeout);
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    return () => {
      window.removeEventListener('keydown', handleEscape);
      // Clean up scroll lock if unmounted while open
      if (isOpen) {
        activeModalsCount--;
        if (activeModalsCount <= 0) {
          activeModalsCount = 0;
          document.body.style.overflow = '';
          document.body.style.paddingRight = '';
        }
      }
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  return createPortal(
    <div 
      className={`fixed inset-0 z-[10000] flex items-end sm:items-center justify-center p-4 transition-opacity duration-300 ${
        isOpen ? 'opacity-100' : 'opacity-0'
      }`}
      aria-modal="true"
      role="dialog"
    >
      {/* Overlay */}
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Content */}
      <div 
        className={`relative w-full ${maxWidth} bg-white dark:bg-brown-900 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden transform transition-all duration-300 ${
          isOpen ? 'translate-y-0 scale-100' : 'translate-y-10 sm:translate-y-0 sm:scale-95'
        } max-h-[85vh] flex flex-col`}
      >
        {/* Header */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-brown-100 dark:border-brown-800">
            {title && (
              <h2 className="text-xl font-bold text-brown-900 dark:text-brown-100 truncate">
                {title}
              </h2>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-brown-50 dark:hover:bg-brown-800 text-brown-500 transition-colors"
                aria-label="Close modal"
              >
                <Icon name="x" className="h-6 w-6" />
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className={`flex-1 overflow-y-auto ${paddingClass}`}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};
