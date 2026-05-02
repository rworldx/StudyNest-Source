import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { dataService } from '../services/dataService';
import { Chat, Message, User } from '../types';

// Query keys for messages and chats
export const messageKeys = {
  all: ['messages'] as const,
  chats: () => [...messageKeys.all, 'chats'] as const,
  chat: (chatId: string) => [...messageKeys.all, 'chat', chatId] as const,
  messages: (chatId: string) => [...messageKeys.all, 'messages', chatId] as const,
};

/**
 * Hook to fetch user's chats with real-time updates
 */
export function useChats() {
  return useQuery({
    queryKey: messageKeys.chats(),
    queryFn: () => dataService.getChats(),
    refetchInterval: 30000, // Refetch every 30 seconds for real-time feel
    select: (chats: Chat[]) => {
      const seenDirectKeys = new Map<string, string>(); // directKey -> conversationId
      const deduped: Chat[] = [];

      // Sort chats by lastActivity desc first to ensure we keep the most active ones
      const sorted = [...chats].sort((a, b) => 
        new Date((b.lastActivity as string | number | Date) || (b as unknown as { updatedAt: string }).updatedAt || 0).getTime() - 
        new Date((a.lastActivity as string | number | Date) || (a as unknown as { updatedAt: string }).updatedAt || 0).getTime()
      );

      for (const chat of sorted) {
        if (chat.type === 'individual') {
          // Compute a canonical directKey if not present
          const dKey = chat.directKey || chat.participants?.map((p: User | string) => typeof p === 'string' ? p : p.id).sort().join('-');
          
          if (dKey) {
            if (seenDirectKeys.has(dKey)) {
              // We already have a newer version of this direct conversation
              continue;
            }
            seenDirectKeys.set(dKey, chat.id);
          }
        }
        deduped.push(chat);
      }
      return deduped;
    }
  });
}

/**
 * Hook to fetch messages with infinite scrolling
 */
export function useMessages(chatId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: messageKeys.messages(chatId),
    queryFn: ({ pageParam }) => dataService.getMessages(chatId, pageParam as number, 50),
    initialPageParam: 1,
    enabled: enabled && !!chatId,
    getNextPageParam: (lastPage: { hasMore: boolean; messages: Message[] }, pages) => {
      return lastPage.hasMore ? pages.length + 1 : undefined;
    },
    refetchInterval: 10000, // Refetch every 10 seconds for real-time updates
    select: (data: { pages: { messages: Message[]; hasMore: boolean; total: number }[]; pageParams: number[] }) => {
      // Flatten pages
      const allMessages = data.pages.flatMap((page) => page.messages || []);
 
      // Deduplicate messages by ID to prevent glitches during pagination/refetch
      const messageMap = new Map<string, Message>();
      for (const m of allMessages) {
        if (m.id) messageMap.set(m.id, m);
      }
      const uniqueMessages = Array.from(messageMap.values());
 
      // Sort ASC (oldest at top, newest at bottom) with fallback for timestamp/createdAt
      const getTs = (m: Message) => new Date(m.timestamp || (m as unknown as { createdAt: string }).createdAt || 0).getTime();
      const sortedMessages = uniqueMessages.sort((a, b) => getTs(a) - getTs(b));
 
      return {
        ...data,
        messages: sortedMessages,
        total: data.pages[0]?.total || 0,
      };
    },
  });
}

/**
 * Hook to send a message with optimistic updates
 */
export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      chatId,
      content,
      type = 'text'
    }: {
      chatId: string;
      content: string;
      type?: Message['type']
    }) => dataService.sendMessage(chatId, content, type || 'text'),

    onMutate: async ({ chatId, content, type }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: messageKeys.messages(chatId) });

      // Snapshot the previous value
      const previousMessages = queryClient.getQueryData(messageKeys.messages(chatId));

      // Create optimistic message
      const optimisticMessage: Message = {
        id: `temp-${Date.now()}`,
        content,
        type: type || 'text',
        timestamp: new Date().toISOString(),
        sender: {
          id: 'current-user', // This should come from auth context
          username: 'You',
          avatar: '',
        },
        status: 'sending',
      };

      // Optimistically update the messages
      queryClient.setQueryData(messageKeys.messages(chatId), (old: { pages: { messages: Message[] }[] } | undefined) => {
        if (!old) return old;

        return {
          ...old,
          pages: old.pages.map((page, index: number) =>
            index === 0
              ? { ...page, messages: [...page.messages, optimisticMessage] }
              : page
          ),
        };
      });

      return { previousMessages, chatId };
    },

    onError: (_err, _variables, context) => {
      // Roll back optimistic update on error
      if (context?.previousMessages) {
        queryClient.setQueryData(
          messageKeys.messages(context.chatId),
          context.previousMessages
        );
      }
    },

    onSettled: (_data, _error, context) => {
      // Always refetch to get the latest state
      if (context?.chatId) {
        queryClient.invalidateQueries({ queryKey: messageKeys.messages(context.chatId) });
      }
      queryClient.invalidateQueries({ queryKey: messageKeys.chats() });
    },
  });
}

/**
 * Hook to mark messages as read
 */
export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ chatId }: { chatId: string }) => {
      // This would call an API endpoint to mark messages as read
      // For now, just return success
      return Promise.resolve(chatId);
    },

    onSuccess: (_data, { chatId }) => {
      // Update the chat's unread count optimistically
      queryClient.setQueryData(messageKeys.chats(), (old: Chat[] | undefined) => {
        if (!old) return old;

        return old.map(chat =>
          chat.id === chatId
            ? { ...chat, unreadCount: 0 }
            : chat
        );
      });
    },
  });
}

/**
 * Hook to delete a message
 */
export function useDeleteMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ messageId }: { messageId: string }) => {
      // This would call an API endpoint to delete the message
      // For now, just return success
      return Promise.resolve(messageId);
    },

    onSuccess: (_data, { messageId }) => {
      // Remove message from all chat queries
      queryClient.setQueriesData(
        { queryKey: messageKeys.all },
        (old: { pages: { messages: Message[] }[] } | undefined) => {
          if (!old?.pages) return old;

          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              messages: page.messages.filter((msg: Message) => msg.id !== messageId),
            })),
          };
        }
      );
    },
  });
}
