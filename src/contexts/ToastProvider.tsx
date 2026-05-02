import React, { useState, useCallback, useRef, useEffect } from 'react';
import { ToastContext, ToastContextType, ToastItem } from './ToastContext.context';

const MAX_VISIBLE = 3;
const DEDUP_WINDOW_MS = 150;

function defaultDuration(type: ToastItem['type']): number {
    if (type === 'error') return 6000;
    if (type === 'warning') return 5000;
    return 4000;
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const recentMessages = useRef<Map<string, number>>(new Map());

    const dismissToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    const showToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
        const dedupKey = `${toast.type}::${toast.message}::${toast.code || ''}::${toast.source || ''}`;
        const now = Date.now();
        const lastShown = recentMessages.current.get(dedupKey);

        if (lastShown && now - lastShown < DEDUP_WINDOW_MS) return;
        recentMessages.current.set(dedupKey, now);

        recentMessages.current.forEach((ts, key) => {
            if (now - ts > DEDUP_WINDOW_MS * 5) recentMessages.current.delete(key);
        });

        const id = `toast-${now}-${Math.random().toString(36).slice(2, 7)}`;
        const duration = toast.duration ?? defaultDuration(toast.type);

        setToasts(prev => {
            const next = [...prev, { ...toast, id }]
                .sort((a, b) => (b.priority ?? 5) - (a.priority ?? 5))
                .slice(0, MAX_VISIBLE);
            return next;
        });

        setTimeout(() => dismissToast(id), duration);
    }, [dismissToast]);

    const showError = useCallback(
        (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) =>
            showToast({ type: 'error', message, ...options }),
        [showToast]
    );

    const showSuccess = useCallback(
        (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) => {
            if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(50);
            showToast({ type: 'success', message, ...options });
        },
        [showToast]
    );

    const showWarning = useCallback(
        (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) =>
            showToast({ type: 'warning', message, ...options }),
        [showToast]
    );

    const showInfo = useCallback(
        (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) =>
            showToast({ type: 'info', message, ...options }),
        [showToast]
    );

    useEffect(() => {
        const handler = (event: Event) => {
            const customEvent = event as CustomEvent<Omit<ToastItem, 'id'>>;
            if (customEvent.detail && customEvent.detail.message) {
                showToast(customEvent.detail);
            }
        };
        window.addEventListener('studynest:toast', handler);
        window.addEventListener('toast:show', handler);
        return () => {
            window.removeEventListener('studynest:toast', handler);
            window.removeEventListener('toast:show', handler);
        };
    }, [showToast]);

    const value: ToastContextType = { toasts, showToast, showError, showSuccess, showWarning, showInfo, dismissToast };
    return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
};
