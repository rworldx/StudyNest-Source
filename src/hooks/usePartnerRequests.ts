import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiService } from '../services/api';
import { dataService } from '../services/dataService';

export const partnerRequestKeys = {
  all: ['partner-requests'] as const,
  lists: () => [...partnerRequestKeys.all, 'list'] as const,
};

/**
 * Hook to fetch partner requests
 */
export function usePartnerRequests() {
  return useQuery({
    queryKey: partnerRequestKeys.all,
    queryFn: () => dataService.getPartnerRequests(),
  });
}

/**
 * Hook to respond to a partner request
 */
export function useRespondToPartnerRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ requestId, action }: { requestId: string; action: 'accept' | 'reject' }) =>
      apiService.respondToPartnerRequest(requestId, action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partnerRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: ['partners'] });
      queryClient.invalidateQueries({ queryKey: ['messages', 'chats'] });
    },
  });
}

/**
 * Hook to send a partner request
 */
export function useSendPartnerRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) => apiService.sendPartnerRequest(targetUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partnerRequestKeys.all });
      queryClient.invalidateQueries({ queryKey: ['users'] }); // Refresh the discover list/user detail
    },
  });
}
