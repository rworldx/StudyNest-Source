import { useMemo } from 'react';
import { useOptimizedFilter, useOptimizedSearch } from '../../../../utils/componentUtils';
import { StudySession } from '../../../../types';

export const useStudySessionsFiltering = (
  currentSessions: StudySession[],
  filters: { subject: string; type: string; date: string; status: string },
  searchTerm: string
) => {
  const sessionFilterFunctions = useMemo(() => ({
    subject: (session: StudySession, subject: unknown) =>
      session.subject.toLowerCase().includes(String(subject).toLowerCase()),
    type: (session: StudySession, type: unknown) => session.type === type,
    date: (session: StudySession, date: unknown) => session.date === date,
  }), []);

  const filteredSessions = useOptimizedFilter(currentSessions, filters, sessionFilterFunctions);
  
  const searchedSessions = useOptimizedSearch(
    filteredSessions,
    searchTerm,
    ['title', 'subject', 'description'],
    { fuzzyMatch: true }
  );

  return searchedSessions;
};
