import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { apiService } from '../services/api';
import { Notification } from '../types';

export const notificationKeys = {
    all: ['notifications'] as const,
    lists: () => [...notificationKeys.all, 'list'] as const,
    list: (filters?: Record<string, unknown>) => [...notificationKeys.lists(), { filters }] as const,
    unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
    counts: () => [...notificationKeys.all, 'counts'] as const,
};

interface RawNotification {
  id?: string;
  _id?: string;
  timestamp?: string | Date;
  createdAt?: string | Date;
  actor?: unknown;
  sender?: unknown;
  isRead?: boolean;
  readAt?: string;
  content?: string;
  message?: string;
  meta?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

/**
 * Normalizes notification object to handle schema changes (sender -> actor, _id -> id)
 */
export const normalizeNotification = (n: RawNotification): Notification | null => {
    if (!n) return null;
    const timestamp = n.timestamp || n.createdAt || new Date().toISOString();
    return {
        ...n,
        id: String(n.id || n._id),
        _id: String(n.id || n._id), // Ensure legacy ID is present and string
        actor: n.actor || n.sender || null,
        isRead: n.isRead === true || !!n.readAt,
        timestamp: timestamp,
        createdAt: String(timestamp), // Ensure string for timeAgo
        message: n.content || n.message || '', 
        metadata: n.meta || n.metadata || {},
    } as unknown as Notification;
};

/**
 * Hook to fetch notifications with infinite scrolling
 */
export function useNotifications(filters?: { type?: string; unread?: boolean }) {
    return useInfiniteQuery({
        queryKey: notificationKeys.list(filters),
        queryFn: async ({ pageParam = 1 }) => {
            const data = await apiService.getNotifications({ ...filters, page: pageParam as number, limit: 20 });
            return {
                ...data,
                notifications: ((data as { notifications?: RawNotification[] }).notifications || []).map((n: RawNotification) => normalizeNotification(n)).filter(Boolean) as Notification[],
            };
        },
        initialPageParam: 1,
        getNextPageParam: (lastPage: unknown) => {
            const page = lastPage as { pagination?: { hasMore?: boolean; page?: number } };
            return page.pagination?.hasMore ? (page.pagination.page || 1) + 1 : undefined;
        },
        staleTime: 30000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
    });
}

/**
 * Hook to fetch unread notifications count
 */
export function useUnreadCount() {
    return useQuery({
        queryKey: notificationKeys.unreadCount(),
        queryFn: async () => {
            const data = await apiService.getUnreadCount();
            return typeof data === 'number' ? data : ('count' in (data as Record<string, unknown>) ? (data as Record<string, unknown>).count as number : 0);
        },
        refetchInterval: 60000,
    });
}

/**
 * Hook to fetch notification counts for all categories
 */
export function useNotificationCounts() {
    return useQuery({
        queryKey: notificationKeys.counts(),
        queryFn: async () => {
            return await apiService.getNotificationCounts();
        },
        refetchInterval: 60000,
    });
}

/**
 * Hook to mark notification as read
 */
export function useMarkNotificationRead() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (notificationId: string) => apiService.markNotificationAsRead(notificationId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: notificationKeys.all });
            queryClient.invalidateQueries({ queryKey: notificationKeys.counts() });
        },
    });
}

/**
 * Hook to mark all notifications as read
 */
export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => apiService.markAllNotificationsAsRead(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: notificationKeys.all });
            queryClient.invalidateQueries({ queryKey: notificationKeys.counts() });
        },
    });
}
