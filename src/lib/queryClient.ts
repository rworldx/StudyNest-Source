import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

// Production-grade React Query configuration
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Stale time: 5 minutes - data is considered fresh for 5 minutes
      staleTime: 5 * 60 * 1000,
      
      // Cache time: 30 minutes - data stays in cache for 30 minutes after becoming unused
      gcTime: 30 * 60 * 1000,
      
      // Refetch on window focus in production for fresh data
      refetchOnWindowFocus: true,
      
      // Retry failed requests 3 times with exponential backoff
      retry: (failureCount, error: unknown) => {
        // Don't retry for 4xx errors (client errors)
        if (axios.isAxiosError(error) && error.response?.status && error.response.status >= 400 && error.response.status < 500) {
          return false;
        }
        return failureCount < 3;
      },
      
      // Exponential backoff retry delay
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      // Retry mutations once on failure
      retry: 1,
      
      // Retry delay for mutations
      retryDelay: 1000,
    },
  },
});

// Performance monitoring and error logging
queryClient.setQueryDefaults(['users'], {
  staleTime: 2 * 60 * 1000, // User data is more dynamic, refresh every 2 minutes
});

queryClient.setQueryDefaults(['sessions'], {
  staleTime: 1 * 60 * 1000, // Session data changes frequently, refresh every minute
});

queryClient.setQueryDefaults(['messages'], {
  staleTime: 30 * 1000, // Message data is real-time, refresh every 30 seconds
});

queryClient.setQueryDefaults(['partner-requests'], {
  staleTime: 2 * 60 * 1000, // Partner requests refresh every 2 minutes
});

// Add query cache subscription for monitoring
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'added') {
    console.debug(`🔄 Query added: ${event.query.queryKey.join(' > ')}`);
  }
  
  if (event.type === 'removed') {
    console.debug(`🗑️ Query removed: ${event.query.queryKey.join(' > ')}`);
  }
});

// Add mutation cache subscription for monitoring
queryClient.getMutationCache().subscribe((event) => {
  if (event.type === 'added' && 'mutation' in event) {
    console.debug(`🔄 Mutation added: ${event.mutation.options.mutationKey?.join(' > ') || 'unnamed'}`);
  }
});
