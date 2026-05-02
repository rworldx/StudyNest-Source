import { useCallback } from 'react';
import { useInfiniteScroll } from '../../../../hooks/useInfiniteScroll';
import { dataService } from '../../../../services/dataService';
import { StudySession } from '../../../../types';

export const useStudySessionsData = () => {
  const fetchAvailable = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    const { sessions, pagination } = await dataService.getSessions({ cursor: cursor || undefined, limit });
    return { data: sessions, pagination };
  }, []);

  const available = useInfiniteScroll<StudySession>(fetchAvailable, 20, 'sessions_available');

  const fetchUserSessions = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    const { sessions, pagination } = await dataService.getSessions({ status: 'my' as const, cursor: cursor || undefined, limit });
    return { data: sessions, pagination };
  }, []);

  const userSessions = useInfiniteScroll<StudySession>(fetchUserSessions, 20, 'sessions_my');

  return {
    available,
    userSessions,
  };
};
