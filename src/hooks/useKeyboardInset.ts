import { useState, useEffect } from 'react';

export interface KeyboardInsetData {
    keyboardPx: number;
    bottomInsetPx: number;
    isOpen: boolean;
    viewportH: number;
}

/**
 * Hook to handle iOS keyboard and dynamic viewports.
 * Uses window.visualViewport to calculate keyboard height and safe area.
 * Writes CSS variables to document.documentElement to use globally without re-rendering.
 * 
 * CSS Variables set:
 * --kb-px: Raw keyboard height in pixels.
 * --kb-inset: Safe area bottom + keyboard height in pixels.
 * --safe-bottom: Safe area inset bottom in pixels.
 */
export function useKeyboardInset(): KeyboardInsetData {
    const [data, setData] = useState<KeyboardInsetData>({
        keyboardPx: 0,
        bottomInsetPx: 0,
        isOpen: false,
        viewportH: typeof window !== 'undefined' ? window.innerHeight : 0,
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;

        // Helper to get safe-area-inset-bottom dynamically
        const getSafeAreaBottom = () => {
            const div = document.createElement('div');
            div.style.paddingBottom = 'env(safe-area-inset-bottom)';
            document.body.appendChild(div);
            const safeArea = parseFloat(getComputedStyle(div).paddingBottom) || 0;
            document.body.removeChild(div);
            return safeArea;
        };

        const updateVars = () => {
            const viewport = window.visualViewport;
            if (!viewport) return;

            const safeBottom = getSafeAreaBottom();

            // Calculate keyboard height using visualViewport
            const windowH = window.innerHeight;
            const visualH = viewport.height;
            const offsetTop = viewport.offsetTop;

            // If the visual viewport is smaller than the innerHeight, keyboard is likely open.
            // Math.round is used to avoid floating point inconsistencies.
            const keyboardPx = Math.max(0, Math.round(windowH - (visualH + offsetTop)));

            // If keyboard is open, iOS typically absorbs the safe area, but to be robust, 
            // we maintain both or add them (this handles different iOS versions safely).
            const bottomInsetPx = keyboardPx > 0 ? keyboardPx : safeBottom;
            const isOpen = keyboardPx > 0;

            // Update React state
            setData({
                keyboardPx,
                bottomInsetPx,
                isOpen,
                viewportH: visualH,
            });

            // Write directly to CSS variables
            document.documentElement.style.setProperty('--kb-px', `${keyboardPx}px`);
            document.documentElement.style.setProperty('--kb-inset', `${bottomInsetPx}px`);
            document.documentElement.style.setProperty('--safe-bottom', `${safeBottom}px`);
        };

        updateVars(); // Initial calculation

        const viewport = window.visualViewport;
        if (viewport) {
            viewport.addEventListener('resize', updateVars);
            viewport.addEventListener('scroll', updateVars);
        }
        window.addEventListener('resize', updateVars);

        return () => {
            if (viewport) {
                viewport.removeEventListener('resize', updateVars);
                viewport.removeEventListener('scroll', updateVars);
            }
            window.removeEventListener('resize', updateVars);
        };
    }, []);

    return data;
}
