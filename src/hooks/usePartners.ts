import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../services/api';

export const partnerKeys = {
  all: ['partners'] as const,
};

/**
 * Hook to fetch user's partners with caching and canonical count
 */
export function usePartners() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: partnerKeys.all,
    queryFn: () => apiService.getPartners(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const { partners = [] } = query.data || {};
  const count = query.data?.count ?? partners.length;

  return {
    ...query,
    partners,
    count,
    refresh: () => queryClient.invalidateQueries({ queryKey: partnerKeys.all })
  };
}
