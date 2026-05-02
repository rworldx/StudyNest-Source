import { StudySession } from '../../../../types';
import { safeParseStartAt } from '../../../../utils/sessionUtils';

export const dedupeById = (sessions: StudySession[]) => {
  const seen = new Map();
  for (const s of sessions) {
    if (!s) continue;
    const id = String(s.id || s._id);
    if (!seen.has(id)) seen.set(id, s);
  }
  return Array.from(seen.values());
};

export const categorizeSessions = (sessions: StudySession[]) => {
  const deduped = dedupeById(sessions);
  const now = Date.now();

  // Cancelled sessions go to "past" category
  const notCancelled = deduped.filter(s => s.status !== 'cancelled');
  const cancelled = deduped.filter(s => s.status === 'cancelled');

  return {
    active: notCancelled.filter((session: StudySession) => {
      const start = safeParseStartAt(session)?.getTime();
      if (!start) return false;
      const duration = (session.durationMinutes || 60) * 60 * 1000;
      const end = start + duration;
      return now >= start && now < end;
    }),
    upcoming: notCancelled.filter((session: StudySession) => {
      const start = safeParseStartAt(session)?.getTime();
      return start ? now < start : false;
    }),
    past: [
      ...notCancelled.filter((session: StudySession) => {
        const start = safeParseStartAt(session)?.getTime();
        if (!start) return true;
        const duration = (session.durationMinutes || 60) * 60 * 1000;
        const end = start + duration;
        return now >= end;
      }),
      ...cancelled
    ],
  };
};
