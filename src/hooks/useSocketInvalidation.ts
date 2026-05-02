import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { socketService } from '../services/socketService';
import { messageKeys } from './useMessages';
import { useToast } from '../contexts/ToastContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext.context';
import { SOCKET_EVENTS } from '../constants/socketEvents';

/**
 * Production-grade Real-time Invalidation Hook
 * 
 * Decouples socket events from React Query invalidation logic.
 * Ensures the UI updates instantly without buried side-effects in services.
 */
export const useSocketInvalidation = () => {
    const queryClient = useQueryClient();
    const { showInfo } = useToast();
    const { t } = useLanguage();
    const { user } = useAuth();
    const currentUserId = (user as { id?: string; _id?: string })?.id || (user as { _id?: string })?._id;

    useEffect(() => {
        if (!socketService) return;

        // 1. Messaging Events
        const handleNewMessage = (data: { conversationId: string }) => {
            // Invalidate chats list to update preview/unread count
            queryClient.invalidateQueries({ queryKey: messageKeys.chats() });
            // Invalidate specific message list
            queryClient.invalidateQueries({ queryKey: messageKeys.messages(data.conversationId) });
        };

        const handleConversationRead = (data: { conversationId: string; readBy: string }) => {
            // Optimistic cache update for read receipts
            queryClient.setQueryData(
                messageKeys.messages(data.conversationId),
                (old: { pages: { messages: { sender?: { id?: string; _id?: string }; senderId?: string; status: string }[] }[] } | undefined) => {
                    if (!old?.pages) return old;
                    return {
                        ...old,
                        pages: old.pages.map((page) => ({
                            ...page,
                            messages: page.messages.map((msg) => {
                                // If the message was sent by someone other than the person who just read,
                                // and it's not already read, mark it as read.
                                const senderId = msg.sender?.id || msg.sender?._id || msg.senderId;
                                if (senderId && senderId !== data.readBy) {
                                    return { ...msg, status: 'read' };
                                }
                                return msg;
                            }),
                        })),
                    };
                }
            );
            // Also invalidate chats to clear unread counts
            queryClient.invalidateQueries({ queryKey: messageKeys.chats() });
        };

        // 2. Partner / Relationship Events
        const handlePartnerRequest = () => {
            queryClient.invalidateQueries({ queryKey: ['partner-requests'] });
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['unread-count'] });
        };

        const handleRelationshipUpdate = () => {
            queryClient.invalidateQueries({ queryKey: ['partner-requests'] });
            queryClient.invalidateQueries({ queryKey: ['users'] });
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
        };

        // 3. Session / Meeting Events
        const handleSessionEvent = () => {
            queryClient.invalidateQueries({ queryKey: ['sessions'] });
        };

        // 4. Presence / Profile
        const handleProfileUpdate = () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        };

        const handleNotification = (data?: { type?: string; byUserId?: string; byUsername?: string }) => {
            if (data?.type === 'room_join' && data?.byUserId !== currentUserId) {
                showInfo(`${data.byUsername || t('common.someone') || 'Someone'} ${t('meeting.joinedRoom') || 'joined the meeting room'}`);
            }
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['unread-count'] });
        };

        // On socket connect/reconnect, refetch notifications to sync state
        const handleSocketConnect = () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['unread-count'] });
        };

        // Register Listeners
        socketService.on('connect', handleSocketConnect);
        socketService.on(SOCKET_EVENTS.NEW_MESSAGE, handleNewMessage);
        socketService.on(SOCKET_EVENTS.MESSAGE_NEW, handleNewMessage);
        socketService.on(SOCKET_EVENTS.CHAT_UPDATED, () => {
            queryClient.invalidateQueries({ queryKey: messageKeys.chats() });
        });
        socketService.on(SOCKET_EVENTS.CONVERSATION_READ, handleConversationRead);
        socketService.on(SOCKET_EVENTS.NEW_PARTNER_REQUEST, handlePartnerRequest);
        socketService.on(SOCKET_EVENTS.PARTNER_REQUEST_UPDATE, handleRelationshipUpdate);
        socketService.on(SOCKET_EVENTS.RELATIONSHIP_UPDATED, handleRelationshipUpdate);
        socketService.on(SOCKET_EVENTS.PARTNERSHIP_REMOVED, handleRelationshipUpdate);
        socketService.on(SOCKET_EVENTS.SESSION_CREATED, handleSessionEvent);
        socketService.on(SOCKET_EVENTS.SESSION_STARTED, handleSessionEvent);
        socketService.on(SOCKET_EVENTS.SESSION_ENDED, handleSessionEvent);
        socketService.on(SOCKET_EVENTS.PARTICIPANT_JOINED_SESSION, handleSessionEvent);
        socketService.on(SOCKET_EVENTS.PARTICIPANT_LEFT_SESSION, handleSessionEvent);
        socketService.on(SOCKET_EVENTS.PROFILE_UPDATED, handleProfileUpdate);
        socketService.on(SOCKET_EVENTS.NOTIFICATION_NEW, handleNotification);
        socketService.on(SOCKET_EVENTS.NOTIFICATIONS_NEW, handleNotification);
        socketService.on(SOCKET_EVENTS.NOTIFICATION_UNREAD_COUNT, handleNotification);

        return () => {
            socketService.off('connect', handleSocketConnect);
            socketService.off(SOCKET_EVENTS.NEW_MESSAGE, handleNewMessage);
            socketService.off(SOCKET_EVENTS.MESSAGE_NEW, handleNewMessage);
            socketService.off(SOCKET_EVENTS.CHAT_UPDATED);
            socketService.off(SOCKET_EVENTS.CONVERSATION_READ, handleConversationRead);
            socketService.off(SOCKET_EVENTS.NEW_PARTNER_REQUEST, handlePartnerRequest);
            socketService.off(SOCKET_EVENTS.PARTNER_REQUEST_UPDATE, handleRelationshipUpdate);
            socketService.off(SOCKET_EVENTS.RELATIONSHIP_UPDATED, handleRelationshipUpdate);
            socketService.off(SOCKET_EVENTS.PARTNERSHIP_REMOVED, handleRelationshipUpdate);
            socketService.off(SOCKET_EVENTS.SESSION_CREATED, handleSessionEvent);
            socketService.off(SOCKET_EVENTS.SESSION_STARTED, handleSessionEvent);
            socketService.off(SOCKET_EVENTS.SESSION_ENDED, handleSessionEvent);
            socketService.off(SOCKET_EVENTS.PARTICIPANT_JOINED_SESSION, handleSessionEvent);
            socketService.off(SOCKET_EVENTS.PARTICIPANT_LEFT_SESSION, handleSessionEvent);
            socketService.off(SOCKET_EVENTS.PROFILE_UPDATED, handleProfileUpdate);
            socketService.off(SOCKET_EVENTS.NOTIFICATION_NEW, handleNotification);
            socketService.off(SOCKET_EVENTS.NOTIFICATIONS_NEW, handleNotification);
            socketService.off(SOCKET_EVENTS.NOTIFICATION_UNREAD_COUNT, handleNotification);
        };
    }, [queryClient, currentUserId, showInfo, t]);
};
