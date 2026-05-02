/**
 * Production-grade session utility functions
 * Handles robust date parsing, timezone-aware status derivation, and formatting
 */

export type SessionStatusUI = 'active' | 'upcoming' | 'past' | 'cancelled';

export interface SessionLogicData {
  scheduledFor?: string | Date;
  date?: string;
  time?: string;
  durationMinutes?: number | string;
  duration?: number | string;
  isActive?: boolean;
  status?: string;
}

/**
 * Robustly parses duration into minutes (supports numbers, "60", "02:00:00", "2h", "90m")
 */
export function parseDurationToMinutes(duration: unknown): number {
  const raw = duration ?? 60;

  // number => assume minutes
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 0 ? raw : 60;
  }

  const s = String(raw).trim().toLowerCase();

  // HH:mm or HH:mm:ss
  if (s.includes(':')) {
    const parts = s.split(':');
    const hh = parseInt(parts[0] || '0', 10) || 0;
    const mm = parseInt(parts[1] || '0', 10) || 0;
    const total = hh * 60 + mm;
    return total > 0 ? total : 60;
  }

  // "2h", "2 hours", "2hour"
  const hMatch = s.match(/(\d+)\s*h/);
  if (hMatch) {
    const h = parseInt(hMatch[1], 10);
    const total = h * 60;
    return total > 0 ? total : 60;
  }

  // "90m", "90 min"
  const mMatch = s.match(/(\d+)\s*m/);
  if (mMatch) {
    const m = parseInt(mMatch[1], 10);
    return m > 0 ? m : 60;
  }

  // plain number string "120"
  const n = parseInt(s, 10);
  return Number.isFinite(n) && n > 0 ? n : 60;
}

/**
 * Robustly parses the start time of a session.
 * 1. Priority: scheduledFor ISO from backend
 * 2. Fallback: date "2026-06-15" + time "13:00"
 * 3. Legacy Fallback: date "15/06/2026" (manual parsing)
 */
export function safeParseStartAt(session: SessionLogicData): Date | null {
  // Support multiple naming conventions from backend transform/populate
  const s = session as Record<string, unknown>;
  const candidate =
    session.scheduledFor ??
    (s.startTime as string | Date | undefined) ??
    (s.dateTime as string | Date | undefined);

  if (candidate) {
    const d = candidate instanceof Date ? candidate : new Date(candidate as string | number);
    if (!isNaN(d.getTime())) return d;
  }

  // 2. Fallback: date (YYYY-MM-DD) + time (HH:mm)
  if (session.date && session.time) {
    // Check if format is YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
      const d = new Date(`${session.date}T${session.time}:00`);
      if (!isNaN(d.getTime())) return d;
    }

    // 3. Fallback: DD/MM/YYYY
    const ddmm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(session.date);
    if (ddmm) {
      const dd = ddmm[1].padStart(2, '0');
      const mm = ddmm[2].padStart(2, '0');
      const yyyy = ddmm[3];
      const d = new Date(`${yyyy}-${mm}-${dd}T${session.time}:00`);
      if (!isNaN(d.getTime())) return d;
    }
  }

  return null;
}

/**
 * Derives the UI status of a session based on current time and duration.
 * Active: now between start and end
 * Upcoming: now before start
 * Past: now after end
 */
export function getSessionStatusUI(session: SessionLogicData, now: Date = new Date()): { status: SessionStatusUI; dateError: boolean } {
  // Check cancelled first
  if (session.status === 'cancelled') {
    return { status: 'cancelled', dateError: false };
  }

  const startAt = safeParseStartAt(session);

  // Normalize duration to minutes using robust utility
  const durationMinutes = parseDurationToMinutes(session.durationMinutes ?? session.duration);

  if (!startAt) {
    return { status: 'upcoming', dateError: true };
  }

  const endAt = new Date(startAt.getTime() + durationMinutes * 60000);

  if (now >= startAt && now <= endAt) {
    return { status: 'active', dateError: false };
  }

  if (now < startAt) {
    return { status: 'upcoming', dateError: false };
  }

  return { status: 'past', dateError: false };
}

/**
 * Formats session date and time in a premium way
 */
export function formatSessionDateTime(date: Date, lang: string = 'en'): string {
  if (!date || isNaN(date.getTime())) return 'Invalid Date';

  // For Arabic, use native Intl
  if (lang === 'ar') {
    return new Intl.DateTimeFormat('ar-SA', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(date);
  }

  // Premium English format: 15 Jun 2026 • 1:00 PM
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  }).format(date).replace(',', '') + ' • ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}
/**
 * Host early join: returns true if the host can enter 15 minutes before start.
 * Returns false for non-hosts or if outside the early join window.
 */
export function canHostEarlyJoin(session: SessionLogicData, isHost: boolean, now: Date = new Date()): boolean {
  if (!isHost) return false;
  const startAt = safeParseStartAt(session);
  if (!startAt) return false;
  const earlyJoinTime = new Date(startAt.getTime() - 15 * 60000);
  return now >= earlyJoinTime && now < startAt;
}

/**
 * Formats duration from minutes to human-readable string (e.g., 2h, 1h 30m, 45m)
 */
export function formatDuration(minutes: number | string): string {
  const mins = typeof minutes === 'string' ? parseInt(minutes, 10) : minutes;
  if (!mins || mins <= 0) return '0m';
  
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}
