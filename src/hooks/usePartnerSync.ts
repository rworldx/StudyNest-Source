import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext.context';
import { partnerRequestKeys } from './usePartnerRequests';
import { partnerKeys } from './usePartners';
import { messageKeys } from './useMessages';
import { userKeys } from './useUsers';

/**
 * Centralized hook to synchronize all partner-related states.
 * Uses React Query cache invalidation to ensure UI updates consistently across the app.
 */
export const usePartnerSync = () => {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const refreshPartnerState = useCallback(async (options?: { lite?: boolean }) => {
    // 1. Mandatory refreshes (Partners + Requests)
    const promises: Promise<unknown>[] = [
      queryClient.invalidateQueries({ queryKey: partnerKeys.all }),
      queryClient.invalidateQueries({ queryKey: partnerRequestKeys.all }),
    ];

    // 2. Full refresh (Profiles + Conversations + Auth State)
    if (!options?.lite) {
      // Refresh Auth Context "Golden Source"
      promises.push(refreshUser(true));
      
      // Invalidate broader lists
      promises.push(queryClient.invalidateQueries({ queryKey: userKeys.all }));
      promises.push(queryClient.invalidateQueries({ queryKey: messageKeys.chats() }));
    }

    await Promise.all(promises);
  }, [queryClient, refreshUser]);

  return { refreshPartnerState };
};
export default usePartnerSync;
