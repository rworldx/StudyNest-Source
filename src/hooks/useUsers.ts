import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dataService } from '../services/dataService';
import { User } from '../types';

// Query keys for consistent cache management
export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters?: Record<string, unknown>) => [...userKeys.lists(), { filters }] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
};

/**
 * Hook to fetch users with filtering and caching
 */
export function useUsers(filters?: {
  subjects?: string[];
  level?: string;
  studyStyle?: string;
  availability?: { day: string; time: string };
  country?: string;
}) {
  return useQuery({
    queryKey: userKeys.list(filters),
    // Prefer discovery API if no direct search term present
    queryFn: async () => {
      // Use new discovery endpoint when available filters apply, else fallback to user search
      const discovery = await dataService.discoverPartners({
        subjects: filters?.subjects,
        learningStyle: filters?.studyStyle,
        country: filters?.country,
      });
      if (discovery?.partners?.length) return discovery.partners;
      return dataService.getUsers(filters);
    },
    enabled: true,
    select: (data) => {
      // Client-side sorting for better UX (by activity, then name)
      return data.sort((a, b) => {
        // Sort by online status first, then by name
        if (a.isOnline !== b.isOnline) {
          return a.isOnline ? -1 : 1;
        }
        // If matchPercentage exists, sort by it descending after online status
        if (typeof a.matchPercentage === 'number' && typeof b.matchPercentage === 'number') {
          if (b.matchPercentage !== a.matchPercentage) return b.matchPercentage - a.matchPercentage;
        }
        return a.username.localeCompare(b.username);
      });
    },
  });
}

/**
 * Hook to fetch a specific user by ID
 */
export function useUser(id: string, enabled = true) {
  return useQuery({
    queryKey: userKeys.detail(id),
    queryFn: () => dataService.getUserById(id),
    enabled: enabled && !!id,
  });
}

/**
 * Hook to update user profile with optimistic updates
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<User> }) =>
      dataService.updateUser(id, updates),
    
    onMutate: async ({ id, updates }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: userKeys.detail(id) });

      // Snapshot the previous value
      const previousUser = queryClient.getQueryData(userKeys.detail(id));

      // Optimistically update to the new value
      queryClient.setQueryData(userKeys.detail(id), (old: User | undefined) => {
        if (!old) return old;
        return { ...old, ...updates };
      });

      // Return a context object with the snapshotted value
      return { previousUser, id };
    },
    
    onError: (_err, _variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousUser) {
        queryClient.setQueryData(userKeys.detail(context.id), context.previousUser);
      }
    },
    
    onSettled: (_data, _error, { id }) => {
      // Always refetch after error or success to ensure we have the latest data
      queryClient.invalidateQueries({ queryKey: userKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}

/**
 * Hook to send partner request with optimistic updates
 */
export function useSendPartnerRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) => dataService.sendPartnerRequest(targetUserId),
    
    onSuccess: () => {
      // Invalidate partner requests queries to refetch fresh data
      queryClient.invalidateQueries({ queryKey: ['partner-requests'] });
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
    
    onError: (error: Error) => {
      console.error('Failed to send partner request:', error);
    },
  });
}

/**
 * Hook to respond to partner request
 */
export function useRespondToPartnerRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ requestId, action }: { requestId: string; action: 'accept' | 'reject' }) =>
      dataService.respondToPartnerRequest(requestId, action),
    
    onSuccess: () => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['partner-requests'] });
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
    
    onError: (error: Error) => {
      console.error('Failed to respond to partner request:', error);
    },
  });
}

/**
 * Hook to prefetch user data for better UX
 */
export function usePrefetchUser() {
  const queryClient = useQueryClient();

  return (id: string) => {
    queryClient.prefetchQuery({
      queryKey: userKeys.detail(id),
      queryFn: () => dataService.getUserById(id),
      staleTime: 2 * 60 * 1000, // 2 minutes
    });
  };
}