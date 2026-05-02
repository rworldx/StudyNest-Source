import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SidebarShellProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Shared shell for all meeting sidebars (Chat, AI, Participants).
 *
 * ┌─────────────────────────────────────────────────────────────┐
 * │ POLICY ALIGNMENT CONTRACT                                   │
 * │                                                             │
 * │ The CSS breakpoint in this component (md: prefix = 768px)   │
 * │ MUST match BP_DESKTOP in useMeetingLayoutPolicy.ts:         │
 * │   const BP_DESKTOP = '(min-width: 768px)';                  │
 * │                                                             │
 * │ The CSS sidebar width (.meeting-sidebar in meeting-room.css)│
 * │ MUST match --meeting-sidebar-w / --meeting-sidebar-w-lg     │
 * │ in globals.css.                                             │
 * │                                                             │
 * │ If you change any breakpoint, update ALL three locations.   │
 * │ Search codebase for "POLICY_BREAKPOINT" to find them.       │
 * └─────────────────────────────────────────────────────────────┘
 *
 * Behavior:
 *   <768px:  OVERLAY — fixed bottom sheet, backdrop, no layout shift.
 *   ≥768px:  INLINE — flex sibling, width from --meeting-sidebar-w.
 *
 * Animation: GPU-accelerated tween, no spring.
 */
export const SidebarShell: React.FC<SidebarShellProps> = ({ isOpen, onClose, children }) => {
  return (
    <AnimatePresence mode="wait">
      {isOpen && (
        <>
          {/* Overlay backdrop — visible below POLICY_BREAKPOINT (md=768px).
              z=200 sits ABOVE the floating control bar (z=100) so the
              backdrop visually dims the controls when the sheet is open. */}
          <motion.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/40 z-[200] md:hidden"
            onClick={onClose}
          />
          {/* Panel — POLICY_BREAKPOINT: overlay below md, inline at md+.
              z=210 sits ABOVE the floating control bar (z=100) so the
              bottom sheet covers the controls instead of being clipped. */}
          <motion.div
            key="sidebar-panel"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
            className={[
              // Overlay mode (below POLICY_BREAKPOINT md=768px)
              'fixed inset-x-0 bottom-0 h-[80dvh] z-[210]',
              // Inline mode (at/above POLICY_BREAKPOINT md=768px)
              'md:inset-auto md:relative md:h-full md:z-auto',
              // Width from layout system (.meeting-sidebar in meeting-room.css)
              'flex flex-col w-full meeting-sidebar flex-shrink-0',
              // Visual
              'bg-[var(--meeting-panel)] md:border-l border-[var(--meeting-panel-border)]',
              'rounded-t-3xl md:rounded-none',
              'shadow-2xl md:shadow-none overflow-hidden',
            ].join(' ')}
            style={{
              willChange: 'transform',
              paddingBottom: 'var(--kb-inset)',
              contain: 'layout',
            }}
          >
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
