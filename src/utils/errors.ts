/**
 * Centralized error handling utility — StudyNest
 *
 * Maps backend error codes, HTTP status codes, and network errors to
 * friendly, actionable user-facing messages. Never leaks technical details.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type ErrorSeverity = 'error' | 'warning' | 'info';
export type ErrorSource =
    | 'auth'
    | 'notes'
    | 'meeting'
    | 'ai'
    | 'upload'
    | 'network'
    | 'session'
    | 'partner'
    | 'messages'
    | 'unknown';

export interface FriendlyError {
    title: string;
    message: string;
    severity: ErrorSeverity;
    /** When true, suppress all UI output — only log to console */
    silent: boolean;
    /** When true, a Retry button should be offered to the user */
    retryable: boolean;
    /** Priority for toast queue ordering — higher = shown first */
    priority: number;
    /** Internal tag for debugging, never shown to user */
    source: ErrorSource;
    /** Original technical message for console/Sentry — NEVER shown to user */
    _technical?: string;
}

// ─── Backend error.code → friendly message map ────────────────────────────────

const ERROR_CODE_MAP: Record<string, Omit<FriendlyError, 'source' | '_technical'>> = {
    // Auth
    INVALID_CREDENTIALS: {
        title: 'Login failed',
        message: 'The email/username or password you entered is incorrect.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 8,
    },
    GOOGLE_ACCOUNT: {
        title: 'Google account',
        message: 'This account was created using Google. Please sign in with Google or use "Forgot Password" to set a password.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 8,
    },
    INVALID_PASSWORD: {
        title: 'Incorrect password',
        message: 'The password you entered is incorrect. Please try again.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 8,
    },
    TOKEN_EXPIRED: {
        title: 'Session expired',
        message: 'Your session has expired. Please log in again.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 9,
    },
    INVALID_TOKEN: {
        title: 'Session expired',
        message: 'Your session has expired. Please log in again.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 9,
    },
    NO_TOKEN: {
        title: 'Please log in',
        message: 'You need to log in to continue.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 9,
    },
    ACCOUNT_INACTIVE: {
        title: 'Account unavailable',
        message: 'Your account is currently unavailable. Please contact support if you believe this is a mistake.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 10,
    },
    USER_BANNED: {
        title: 'Account suspended',
        message: 'Your account has been suspended. Please contact support.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 10,
    },
    EMAIL_EXISTS: {
        title: 'Email already registered',
        message: 'An account with this email already exists. Try logging in instead.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 7,
    },
    USERNAME_TAKEN: {
        title: 'Username unavailable',
        message: 'This username is already in use. Please choose a different one.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 7,
    },
    UNAUTHORIZED: {
        title: 'Access restricted',
        message: "You don't have permission to perform this action.",
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 8,
    },
    EMAIL_NOT_VERIFIED: {
        title: 'Verification required',
        message: 'Please verify your email to unlock all features.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 6,
    },
    VERIFICATION_REQUIRED: {
        title: 'Verification required',
        message: 'Please verify your email to unlock all features.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 6,
    },
    LIMITED_ACCESS: {
        title: 'Access restricted',
        message: "You don't have access to this feature yet.",
        severity: 'info',
        silent: false,
        retryable: false,
        priority: 5,
    },
    LOGIN_ERROR: {
        title: 'Login failed',
        message: 'Failed to sign in. Please check your credentials or try again later.',
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 8,
    },
    SERVER_ERROR: {
        title: 'Server trouble',
        message: 'Our system is having trouble right now. Please try again in a moment.',
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 8,
    },
    SEND_VERIFICATION_ERROR: {
        title: 'Email failed',
        message: 'Could not send verification email. Please check your email settings or try again.',
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 8,
    },
    SERVICE_WARMING_UP: {
        title: 'Server waking up',
        message: 'Server is waking up... Please wait a moment while we get things ready.',
        severity: 'info',
        silent: false,
        retryable: true,
        priority: 6,
    },
    // Session / Meeting
    SESSION_FULL: {
        title: 'Session is full',
        message: 'This study session has reached its maximum number of participants.',
        severity: 'warning',
        silent: false,
        retryable: true,
        priority: 7,
    },
    SESSION_ENDED: {
        title: 'Session ended',
        message: 'There are no active sessions available. Try creating one!',
        severity: 'info',
        silent: false,
        retryable: true,
        priority: 7,
    },
    // Partner System DM Restrictions
    DM_NOT_PARTNERS: {
        title: 'errors.dmNotPartnersTitle',
        message: 'errors.dmNotPartnersMessage',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 6,
    },
    DM_BLOCKED: {
        title: 'errors.dmBlockedTitle',
        message: 'errors.dmBlockedMessage',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 6,
    },
    PARTICIPANT_REMOVED: {
        title: 'You were removed',
        message: 'You have been removed from this session by the host.',
        severity: 'warning',
        silent: false,
        retryable: false,
        priority: 8,
    },
    PRIVATE_SESSION: {
        title: 'Private session',
        message: 'This session is private. You need an invitation to join.',
        severity: 'info',
        silent: false,
        retryable: false,
        priority: 6,
    },
    // Notes
    NOTE_NOT_FOUND: {
        title: 'Note not found',
        message: "This note doesn't exist or may have been deleted.",
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 6,
    },
    NOTE_NOT_ACCESSIBLE: {
        title: 'Note not accessible',
        message: "You don't have access to this note.",
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 6,
    },
    PUBLISH_FAILED: {
        title: 'Publishing failed',
        message: 'We could not publish your note. Please try again.',
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 7,
    },
    // Upload
    FILE_TOO_LARGE: {
        title: 'File too large',
        message: 'The file you selected is too large. Please upload a smaller file.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 7,
    },
    UNSUPPORTED_FILE_TYPE: {
        title: 'Unsupported file type',
        message: 'This file type is not supported. Please try a different format.',
        severity: 'error',
        silent: false,
        retryable: false,
        priority: 7,
    },
    UPLOAD_FAILED: {
        title: 'Upload failed',
        message: 'We could not upload your file. Please try again.',
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 7,
    },
    // AI
    AI_UNAVAILABLE: {
        title: 'AI is unavailable',
        message: 'The AI assistant is temporarily unavailable. Please try again later.',
        severity: 'warning',
        silent: false,
        retryable: true,
        priority: 6,
    },
    AI_RATE_LIMITED: {
        title: 'Too many requests',
        message: "You've reached the AI usage limit. Please wait a moment and try again.",
        severity: 'warning',
        silent: false,
        retryable: true,
        priority: 6,
    },
    // Chunk load
    CHUNK_LOAD_ERROR: {
        title: 'Page failed to load',
        message: "We couldn't load this page. Please refresh and try again.",
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 9,
    },
    RATE_LIMIT_EXCEEDED: {
        title: 'Too many attempts',
        message: 'You\'ve made too many requests. Please wait 2 minutes and try again.',
        severity: 'warning',
        silent: false,
        retryable: true,
        priority: 8,
    },
};

// ─── HTTP status → friendly message fallback ──────────────────────────────────

function fromStatus(status: number): Omit<FriendlyError, 'source' | '_technical'> {
    if (status === 429) {
        return {
            title: 'Too many attempts',
            message: 'You\'ve made too many requests. Please wait 2 minutes and try again.',
            severity: 'warning',
            silent: false,
            retryable: true,
            priority: 8,
        };
    }
    if (status === 401) {
        return {
            title: 'Session expired',
            message: 'Your session has expired. Please log in again.',
            severity: 'warning',
            silent: false,
            retryable: false,
            priority: 9,
        };
    }
    if (status === 403) {
        return {
            title: 'Access restricted',
            message: "You don't have permission to perform this action.",
            severity: 'error',
            silent: false,
            retryable: false,
            priority: 8,
        };
    }
    if (status === 404) {
        return {
            title: 'Not found',
            message: "The item you're looking for doesn't exist or has been moved.",
            severity: 'error',
            silent: false,
            retryable: false,
            priority: 5,
        };
    }
    if (status >= 500) {
        return {
            title: 'Server error',
            message: 'Our system is having trouble right now. Please try again in a moment.',
            severity: 'error',
            silent: false,
            retryable: true,
            priority: 8,
        };
    }
    return {
        title: 'Something went wrong',
        message: "We couldn't complete your request right now. Please try again.",
        severity: 'error',
        silent: false,
        retryable: true,
        priority: 5,
    };
}

// ─── Network / offline ────────────────────────────────────────────────────────

const NETWORK_ERROR: Omit<FriendlyError, 'source' | '_technical'> = {
    title: 'Connection problem',
    message: 'Please check your internet connection and try again.',
    severity: 'error',
    silent: false,
    retryable: true,
    priority: 9,
};

const GENERIC_ERROR: Omit<FriendlyError, 'source' | '_technical'> = {
    title: 'Something went wrong',
    message: "We couldn't complete your request right now. Please try again.",
    severity: 'error',
    silent: false,
    retryable: true,
    priority: 5,
};

// ─── Helper guards ────────────────────────────────────────────────────────────

export function isNetworkError(error: unknown): boolean {
    const err = error as { code?: string; message?: string };
    return (
        err?.code === 'ECONNABORTED' ||
        err?.code === 'ERR_NETWORK' ||
        err?.message === 'Network Error' ||
        (!navigator.onLine)
    );
}

export function isChunkLoadError(error: unknown): boolean {
    const err = error as { message?: string; name?: string };
    const msg: string = err?.message || err?.name || '';
    return (
        msg.toLowerCase().includes('chunk') ||
        msg.toLowerCase().includes('dynamically imported module') ||
        msg.toLowerCase().includes('failed to fetch') ||
        err?.name === 'ChunkLoadError'
    );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function getFriendlyError(
    error: unknown,
    source: ErrorSource = 'unknown'
): FriendlyError {
    const err = error as { 
      response?: { 
        data?: { 
          error?: { message?: string; code?: string };
          message?: string;
        };
        status?: number;
      };
      message?: string;
      friendly?: { code?: string };
    };

    // Preserve technical message for console/Sentry
    const technical =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        String(error);

    // 1. Chunk / dynamic import failures
    if (isChunkLoadError(error)) {
        return { ...ERROR_CODE_MAP.CHUNK_LOAD_ERROR, source, _technical: technical };
    }

    // 2. Network / offline
    if (isNetworkError(error)) {
        return { ...NETWORK_ERROR, source, _technical: technical };
    }

    // 3. Backend error.code — highest specificity
    const backendCode: string | undefined =
        err?.response?.data?.error?.code ||
        err?.friendly?.code;
    if (backendCode && ERROR_CODE_MAP[backendCode]) {
        return { ...ERROR_CODE_MAP[backendCode], source, _technical: technical };
    }

    // 4. HTTP status fallback
    const status: number | undefined = err?.response?.status;
    if (status) {
        return { ...fromStatus(status), source, _technical: technical };
    }

    // 5. Generic fallback
    return { ...GENERIC_ERROR, source, _technical: technical };
}

// ─── Form field errors ────────────────────────────────────────────────────────

/**
 * Extracts inline field-level friendly message from a backend error.
 * Maps backend field names to friendly messages matching the spec.
 */
export function getFormFieldError(error: unknown, field: string): string | null {
    const err = error as {
      response?: {
        data?: {
          error?: {
            details?: Array<{ path?: string; field?: string; msg?: string; message?: string }>;
            field?: string;
            message?: string;
          }
        }
      }
    };

    // From express-validator details array
    const details = err?.response?.data?.error?.details || [];
    const match = details.find((d) => d.path === field || d.field === field);
    if (match) {
        return match.msg || match.message || null;
    }

    // From single field error
    const errField = err?.response?.data?.error?.field;
    const errMsg = err?.response?.data?.error?.message;
    if (errField === field && errMsg) {
        return errMsg;
    }

    return null;
}

// ─── Friendly field validation messages  ─────────────────────────────────────

export const FIELD_MESSAGES = {
    emailInvalid: 'Please enter a valid email address.',
    passwordTooShort: 'Password must be at least 8 characters.',
    usernameTaken: 'This username is already in use.',
    fieldRequired: 'This field is required.',
    passwordMismatch: 'Passwords do not match.',
    invalidPhone: 'Please enter a valid phone number.',
} as const;
