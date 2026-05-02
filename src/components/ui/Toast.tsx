import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useToast, type ToastItem } from '../../contexts/ToastContext';

// ─── Single toast card ────────────────────────────────────────────────────────

const TYPE_STYLES: Record<ToastItem['type'], { bar: string; icon: string; iconColor: string }> = {
    error: { bar: 'bg-red-500', icon: '✕', iconColor: 'text-red-500' },
    warning: { bar: 'bg-amber-400', icon: '⚠', iconColor: 'text-amber-500' },
    success: { bar: 'bg-emerald-500', icon: '✓', iconColor: 'text-emerald-500' },
    info: { bar: 'bg-blue-500', icon: 'ℹ', iconColor: 'text-blue-500' },
};

interface ToastCardProps {
    toast: ToastItem;
    onDismiss: (id: string) => void;
}

function ToastCard({ toast, onDismiss }: ToastCardProps) {
    const [visible, setVisible] = useState(false);
    const style = TYPE_STYLES[toast.type];

    // Trigger enter animation
    useEffect(() => {
        const t = setTimeout(() => setVisible(true), 20);
        return () => clearTimeout(t);
    }, []);

    const handleDismiss = () => {
        setVisible(false);
        setTimeout(() => onDismiss(toast.id), 300);
    };

    return (
        <div
            role="alert"
            aria-live="assertive"
            className={`
        relative flex items-start gap-3 w-full max-w-sm
        bg-white dark:bg-gray-800
        rounded-2xl shadow-xl border border-gray-200/60 dark:border-gray-700/60
        px-4 py-3 pr-10
        transition-all duration-300 ease-out
        ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}
      `}
        >
            {/* Left accent bar */}
            <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl ${style.bar}`} />

            {/* Icon */}
            <span className={`mt-0.5 text-base font-bold flex-shrink-0 ${style.iconColor}`}>
                {style.icon}
            </span>

            {/* Content */}
            <div className="flex-1 min-w-0">
                {toast.title && (
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-tight mb-0.5">
                        {toast.title}
                    </p>
                )}
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-snug">
                    {toast.message}
                </p>
                {toast.onRetry && (
                    <button
                        onClick={() => { toast.onRetry?.(); handleDismiss(); }}
                        className="mt-2 text-xs font-semibold text-brown-600 dark:text-brown-400 hover:underline focus:outline-none"
                    >
                        Retry
                    </button>
                )}
            </div>

            {/* Dismiss */}
            <button
                onClick={handleDismiss}
                aria-label="Dismiss notification"
                className="absolute top-2.5 right-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-lg leading-none focus:outline-none"
            >
                ×
            </button>
        </div>
    );
}

// ─── Toast container — rendered via portal ────────────────────────────────────

export default function ToastContainer() {
    const { toasts, dismissToast } = useToast();

    if (toasts.length === 0) return null;

    return createPortal(
        <div
            className="fixed bottom-6 right-4 z-[9999] flex flex-col gap-3 items-end pointer-events-none"
            aria-label="Notifications"
        >
            {toasts.map(toast => (
                <div key={toast.id} className="pointer-events-auto w-full max-w-sm">
                    <ToastCard toast={toast} onDismiss={dismissToast} />
                </div>
            ))}
        </div>,
        document.body
    );
}
