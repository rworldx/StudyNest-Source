import { useState, useEffect, useMemo, useCallback } from 'react';

interface UseMeetingTimerProps {
  sessionData?: {
    date: string;
    time: string;
    duration: string;
  };
}

export const useMeetingTimer = ({ sessionData }: UseMeetingTimerProps) => {
  // Real timer - parse session data for timer
  const sessionStartTime = useMemo(() => {
    if (sessionData?.date && sessionData?.time) {
      return new Date(`${sessionData.date}T${sessionData.time}`);
    }
    return new Date(); // Demo session starts now
  }, [sessionData]);

  const sessionDurationMinutes = useMemo(() => {
    if (sessionData?.duration) {
      const durationMatch = sessionData.duration.match(/(\d+)h?\s*(\d+)?m?/);
      const hours = parseInt(durationMatch?.[1] || '0', 10);
      const minutes = parseInt(durationMatch?.[2] || '0', 10);
      return (hours * 60) + minutes;
    }
    return 120; // Default 2 hours for demo
  }, [sessionData]);

  // High-performance timer implementation (non-blocking)
  const [timerState, setTimerState] = useState({
    elapsed: 0,
    remaining: sessionDurationMinutes * 60,
    formattedRemaining: '2:00:00',
    isOvertime: false,
    alertLevel: 'normal' as 'normal' | 'warning' | 'critical'
  });

  const getTimerColor = useCallback(() => {
    if (timerState.isOvertime) return '#ef4444';
    if (timerState.alertLevel === 'critical') return '#f59e0b';
    if (timerState.alertLevel === 'warning') return '#f59e0b';
    return '#10b981';
  }, [timerState.isOvertime, timerState.alertLevel]);

  const getTimerBackground = useCallback(() => {
    if (timerState.isOvertime) return 'bg-red-500/20';
    if (timerState.alertLevel === 'critical') return 'bg-orange-500/20';
    if (timerState.alertLevel === 'warning') return 'bg-yellow-500/20';
    return 'bg-green-500/20';
  }, [timerState.isOvertime, timerState.alertLevel]);

  // Update timer every second (non-blocking)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const startTime = sessionStartTime.getTime();

      // Validate timestamps to prevent NaN
      if (isNaN(now) || isNaN(startTime) || !isFinite(startTime)) {
        return;
      }

      const elapsed = Math.floor((now - startTime) / 1000);
      const remaining = Math.max(0, (sessionDurationMinutes * 60) - elapsed);
      const isOvertime = remaining === 0;

      const hours = Math.floor(remaining / 3600);
      const minutes = Math.floor((remaining % 3600) / 60);
      const seconds = remaining % 60;

      const safeHours = isNaN(hours) ? 0 : hours;
      const safeMinutes = isNaN(minutes) ? 0 : minutes;
      const safeSeconds = isNaN(seconds) ? 0 : seconds;

      const formattedRemaining = `${safeHours}:${safeMinutes.toString().padStart(2, '0')}:${safeSeconds.toString().padStart(2, '0')}`;

      let alertLevel: 'normal' | 'warning' | 'critical' = 'normal';
      if (remaining <= 300) alertLevel = 'critical'; // 5 minutes
      else if (remaining <= 600) alertLevel = 'warning'; // 10 minutes

      setTimerState({
        elapsed,
        remaining,
        formattedRemaining,
        isOvertime,
        alertLevel
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStartTime, sessionDurationMinutes]);

  return { timerState, getTimerColor, getTimerBackground };
};
