import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface PortalDropdownProps {
    /** The trigger button ref or element to anchor the dropdown to */
    triggerRef: React.RefObject<HTMLElement>;
    /** Whether the dropdown is open */
    isOpen: boolean;
    /** Called when the dropdown should close */
    onClose: () => void;
    /** Dropdown content (menu items) */
    children: React.ReactNode;
    /** Additional className for the dropdown container */
    className?: string;
}

/**
 * Portal-based dropdown that renders to document.body,
 * escaping any overflow:hidden / stacking-context parents.
 * 
 * Automatically flips above the trigger if there isn't
 * enough space below (Instagram-style collision handling).
 */
const PortalDropdown: React.FC<PortalDropdownProps> = ({
    triggerRef,
    isOpen,
    onClose,
    children,
    className = '',
}) => {
    const menuRef = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState<{ top: number; left: number; flipped: boolean }>({
        top: 0,
        left: 0,
        flipped: false,
    });

    // Calculate position based on trigger element
    const updatePosition = useCallback(() => {
        if (!triggerRef.current || !menuRef.current) return;

        const triggerRect = triggerRef.current.getBoundingClientRect();
        const menuRect = menuRef.current.getBoundingClientRect();
        const menuWidth = 192; // w-48 = 12rem = 192px
        const gap = 8; // mt-2 equivalent

        const spaceBelow = window.innerHeight - triggerRect.bottom - gap;
        const spaceAbove = triggerRect.top - gap;
        const shouldFlip = spaceBelow < menuRect.height && spaceAbove > spaceBelow;

        // Align right edge of menu with right edge of trigger
        let left = triggerRect.right + window.scrollX - menuWidth;
        // Clamp to viewport
        if (left < 8) left = 8;
        if (left + menuWidth > window.innerWidth + window.scrollX - 8) {
            left = window.innerWidth + window.scrollX - menuWidth - 8;
        }

        const top = shouldFlip
            ? triggerRect.top + window.scrollY - menuRect.height - gap
            : triggerRect.bottom + window.scrollY + gap;

        setPosition({ top, left, flipped: shouldFlip });
    }, [triggerRef]);

    // Recalculate on open, scroll, resize
    useEffect(() => {
        if (!isOpen) return;

        // Initial position (requestAnimationFrame so the menu is rendered first)
        requestAnimationFrame(updatePosition);

        const handleScrollOrResize = () => updatePosition();
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);

        return () => {
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [isOpen, updatePosition]);

    // Close on click outside
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                menuRef.current && !menuRef.current.contains(target) &&
                triggerRef.current && !triggerRef.current.contains(target)
            ) {
                onClose();
            }
        };

        // Use setTimeout to avoid the opening click from immediately closing
        const timer = setTimeout(() => {
            document.addEventListener('mousedown', handleClickOutside);
        }, 0);

        return () => {
            clearTimeout(timer);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen, onClose, triggerRef]);

    // Close on Escape key
    useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return createPortal(
        <div
            ref={menuRef}
            className={`w-48 bg-white dark:bg-brown-900 rounded-lg shadow-xl border border-brown-100 dark:border-brown-800 overflow-hidden ${className}`}
            style={{
                top: position.top,
                left: position.left,
                zIndex: 9999,
                position: 'absolute',
            }}
        >
            {children}
        </div>,
        document.body
    );
};

export default PortalDropdown;
