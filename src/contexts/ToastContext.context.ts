import { createContext, useContext } from 'react';
import type { ErrorSeverity } from '../utils/errors';

export interface ToastItem {
    id: string;
    title?: string;
    message: string;
    type: ErrorSeverity | 'success' | 'info';
    onRetry?: () => void;
    duration?: number;
    priority?: number;
    code?: string;
    source?: string;
}

export interface ToastContextType {
    toasts: ToastItem[];
    showToast: (toast: Omit<ToastItem, 'id'>) => void;
    showError: (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) => void;
    showSuccess: (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) => void;
    showWarning: (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) => void;
    showInfo: (message: string, options?: Partial<Omit<ToastItem, 'id' | 'type' | 'message'>>) => void;
    dismissToast: (id: string) => void;
}

export const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = (): ToastContextType => {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast must be used within ToastProvider');
    return ctx;
};
