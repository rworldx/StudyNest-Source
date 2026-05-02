import { useEffect, useRef } from 'react';
import apiService from '../services/api';
import { useAuth } from '../contexts/AuthContext.context';

/**
 * Tracks realistic study time:
 * - Sends increments at most every 5 minutes
 * - Sends only when tab is visible (foreground)
 * - Caps each send to 5 minutes
 * - Flushes on visibility change and unmount
 * - source: 'session' | 'meeting' | 'notes' | 'ai' — forwarded to the backend
 */
export function useRealisticTimeTracker(
  onUpdate?: (data: { todayMinutes: number; currentStreak: number; longestStreak: number; totalHours?: number; updatedToday: boolean }) => void,
  source = 'app'
) {
  const { user, token } = useAuth();
  const startRef = useRef<number>(Date.now());
  const visibleRef = useRef<boolean>(true);
  const isSubmittingRef = useRef<boolean>(false);

  useEffect(() => {
    // If no user or token, reset baseline and stop
    if (!user || !token) {
      startRef.current = Date.now();
      return;
    }

    const flush = async () => {
      const now = Date.now();
      const elapsedMs = now - startRef.current;
      if (elapsedMs <= 0) return;
      
      const minutes = Math.min(Math.floor(elapsedMs / 60000), 5); // cap per flush
      
      if (minutes > 0) {
        // Prevent 401 spam: Check direct localStorage to ensure session isn't physically gone
        const currentToken = typeof window !== 'undefined' ? localStorage.getItem('studynest_token') : null;
        if (!currentToken || isSubmittingRef.current) {
          startRef.current = Date.now();
          return;
        }

        try {
          isSubmittingRef.current = true;
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
          const data = await apiService.tickStreak(minutes, tz, source);
          onUpdate?.(data);
        } catch (err: unknown) {
          // Silent handling of streak tick errors (401/403/etc)
          if (import.meta.env.DEV) {
            const errorObj = err as { response?: { status: number }; message?: string };
            console.debug('[useRealisticTimeTracker] Streak tick ignored:', errorObj.response?.status || errorObj.message);
          }
        } finally {
          isSubmittingRef.current = false;
          startRef.current = Date.now();
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // leaving foreground → flush
        if (visibleRef.current) flush();
        visibleRef.current = false;
      } else {
        // entering foreground → reset timer baseline
        visibleRef.current = true;
        startRef.current = Date.now();
      }
    };

    // Interval: every 5 minutes flush if visible
    const intervalId = window.setInterval(() => {
      if (!document.hidden) flush();
    }, 5 * 60 * 1000);

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      // final flush only if we still have authed state
      if (user && token) {
        flush();
      }
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [onUpdate, source, user, token]);
}

export default useRealisticTimeTracker;
