import React, { useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';

import apiService from '../../services/api';
import { NotificationsSkeleton } from '../common/Skeletons';
import DataRegion from '../common/DataRegion';
import { useScrollPersistence } from '../../contexts/NavigationContext';
import { useToast } from '../../contexts/ToastContext';
import { useNotifications, useMarkNotificationRead, useMarkAllNotificationsRead, useUnreadCount, notificationKeys, useNotificationCounts } from '../../hooks/useNotifications';
import { useRespondToPartnerRequest } from '../../hooks/usePartnerRequests';
import { useQueryClient } from '@tanstack/react-query';
import { useRestrictedAction } from '../../hooks/useRestrictedAction';

// ─── Types ────────────────────────────────────────────────────────────────────
type NotifType =
  | 'partner_request' | 'partner_accepted' | 'partner_rejected'
  | 'session_invitation' | 'session_started' | 'session_reminder' | 'session_cancelled'
  | 'message_received'
  | 'note_liked' | 'note_commented' | 'comment_reply'
  | 'goal_achieved' | 'streak_milestone' | 'weekly_summary' | 'streak_lost' | 'streak_expiry_warning'
  | 'system_announcement' | 'security_alert' | 'security_new_device_login' | 'login_recorded'
  | 'activity_streak'
  | 'room_join' | 'room_call' | 'room_joined';

interface Notification {
  id: string;
  type: NotifType;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  timeAgo?: string;
  entityId?: string;
  entityType?: string;
  actor?: {
    _id: string;
    username: string;
    nickname?: string;
    profileImage?: string;
    avatar?: string;
  };
  data?: {
    url?: string;
    actionRequired?: boolean;
    partnerId?: string;
    partnerRequestId?: string;
    requestId?: string;
    sessionId?: string;
    noteId?: string;
  };
  metadata?: {
    deviceLabel?: string;
    locationLabel?: string;
    timezone?: string;
    ip?: string;
    timeLocalISO?: string;
    locationNote?: string;
  };
  severity?: 'info' | 'warning' | 'critical';
}

type Tab = 'all' | 'unread' | 'social' | 'sessions' | 'messages' | 'activity' | 'security';

const TAB_TYPES: Partial<Record<Tab, NotifType[]>> = {
  social: ['partner_request', 'partner_accepted', 'partner_rejected'],
  sessions: ['session_invitation', 'session_started', 'session_reminder', 'session_cancelled'],
  messages: ['message_received', 'room_join', 'room_call', 'room_joined'],
  activity: ['note_liked', 'note_commented', 'comment_reply', 'goal_achieved', 'streak_milestone', 'weekly_summary', 'system_announcement', 'activity_streak', 'streak_lost', 'streak_expiry_warning'],
  security: ['security_alert', 'security_new_device_login', 'login_recorded'],
};

const TABS: { id: Tab; labelKey: string }[] = [
  { id: 'all', labelKey: 'notificationsPg.tabs.all' },
  { id: 'unread', labelKey: 'notificationsPg.tabs.unread' },
  { id: 'social', labelKey: 'notificationsPg.tabs.social' },
  { id: 'sessions', labelKey: 'notificationsPg.tabs.sessions' },
  { id: 'messages', labelKey: 'notificationsPg.tabs.messages' },
  { id: 'activity', labelKey: 'notificationsPg.tabs.activity' },
  { id: 'security', labelKey: 'notificationsPg.tabs.security' },
];

// ─── Icon helpers ─────────────────────────────────────────────────────────────
function getEmoji(type: NotifType): string {
  const map: Record<NotifType, string> = {
    partner_request: '🤝', partner_accepted: '✅', partner_rejected: '❌',
    session_invitation: '📅', session_started: '🚀', session_reminder: '⏰', session_cancelled: '🚫',
    message_received: '💬',
    note_liked: '❤️', note_commented: '💭', comment_reply: '↩️',
    goal_achieved: '🏆', streak_milestone: '🔥', weekly_summary: '📊',
    system_announcement: '📢', security_alert: '🔒',
    security_new_device_login: '🛡️', login_recorded: '🔑', activity_streak: '🔥',
    room_join: '📹', room_call: '📞', room_joined: '👥',
    streak_lost: '💔', streak_expiry_warning: '⚠️',
  };
  return map[type] ?? '🔔';
}

function getBubble(type: NotifType): string {
  if (['partner_request', 'partner_accepted', 'partner_rejected'].includes(type)) return 'bg-blue-100 dark:bg-blue-900/30';
  if (['session_invitation', 'session_started', 'session_reminder', 'session_cancelled'].includes(type)) return 'bg-purple-100 dark:bg-purple-900/30';
  if (type === 'message_received') return 'bg-indigo-100 dark:bg-indigo-900/30';
  if (['room_join', 'room_call', 'room_joined'].includes(type)) return 'bg-green-100 dark:bg-green-900/30';
  if (['note_liked', 'note_commented', 'comment_reply'].includes(type)) return 'bg-pink-100 dark:bg-pink-900/30';
  if (['goal_achieved', 'streak_milestone', 'activity_streak'].includes(type)) return 'bg-amber-100 dark:bg-amber-900/30';
  if (type === 'security_alert' || type === 'security_new_device_login' || type === 'login_recorded') return 'bg-red-100 dark:bg-red-900/30';
  return 'bg-gray-100 dark:bg-gray-800';
}

function formatLocalTime(isoStr?: string, tz?: string): string {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    return d.toLocaleString(undefined, {
      month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }) + (tz ? ` (${tz})` : '');
  } catch {
    return isoStr;
  }
}

function formatTime(iso: string, t: (key: string) => string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return t('notificationsPg.time.justNow');
  if (diff < 3600) return `${Math.floor(diff / 60)}${t('notificationsPg.time.mAgo')}`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}${t('notificationsPg.time.hAgo')}`;
  return `${Math.floor(diff / 86400)}${t('notificationsPg.time.dAgo')}`;
}

// ─── Security Detail Row ──────────────────────────────────────────────────────
const DetailRow: React.FC<{ label: string; value: string; muted?: boolean }> = ({ label, value, muted }) => (
  <div className="flex items-start gap-2 text-xs">
    <span className="text-brown-400 dark:text-brown-500 min-w-[70px] font-medium">{label}</span>
    <span className={muted ? 'text-brown-400 dark:text-brown-500 italic' : 'text-brown-700 dark:text-brown-300'}>{value}</span>
  </div>
);

// ─── Notification Card ────────────────────────────────────────────────────────
const NotifCard: React.FC<{
  n: Notification;
  onDelete: (id: string) => void;
  onNavigate: (n: Notification) => void;
  t: (key: string) => string;
  onAcceptPartner?: (id: string, senderId: string) => void;
  onDeclinePartner?: (id: string, senderId: string) => void;
}> = ({ n, onDelete, onNavigate, t, onAcceptPartner, onDeclinePartner }) => {
  const isSecurityDevice = n.type === 'security_new_device_login' || n.type === 'login_recorded';
  const meta = n.metadata;

  // Extract the partner ID from the notification (often the actor ID)
  const getPartnerId = () => {
    // If API payload puts it in actor._id
    if (n.actor?._id) return n.actor._id;
    // Fallback if data is present
    if (n.data && (n.data as Record<string, unknown>).userId) return String((n.data as Record<string, unknown>).userId);
    // Fallback string parsing if needed (very last resort)
    return '';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -60 }}
      className={`group relative glass-element rounded-xl sm:rounded-2xl p-3 sm:p-4 cursor-pointer transition-all hover:shadow-md ${!n.isRead ? 'border-l-4 border-l-brown-500' : 'border-l-4 border-l-transparent'
        } ${isSecurityDevice ? 'ring-1 ring-red-200 dark:ring-red-900/40' : ''}`}
      onClick={() => onNavigate(n)}
    >
      <div className="flex items-start gap-4">
        <div className={`flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center overflow-hidden border-2 border-white dark:border-white/10 shadow-sm ${n.actor ? '' : getBubble(n.type)}`}>
          {n.actor && (n.actor.profileImage || n.actor.avatar) ? (
            <img 
              src={n.actor.profileImage || n.actor.avatar} 
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
              alt={n.actor.nickname} 
              className="w-full h-full object-cover" 
            />
          ) : n.actor ? (
            <div className={`w-full h-full flex items-center justify-center text-white font-bold bg-gradient-to-br from-brown-500 to-brown-700`}>
              {n.actor.nickname?.[0]?.toUpperCase() || n.actor.username?.[0]?.toUpperCase()}
            </div>
          ) : (
            <span className="text-xl sm:text-2xl">{getEmoji(n.type)}</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <p className={`text-sm font-semibold leading-snug ${!n.isRead ? 'text-brown-900 dark:text-brown-50' : 'text-brown-700 dark:text-brown-300'
                }`}>
                {n.title}
              </p>
              {n.actor && (n.type === 'partner_request' || n.type === 'message_received') ? (
                <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">
                  @{n.actor.username}
                </p>
              ) : null}
              <p className="text-sm text-brown-600 dark:text-brown-400 mt-1 line-clamp-2">
                {n.message}
              </p>

              {/* Rich security metadata */}
              {isSecurityDevice && meta && (
                <div className="mt-2.5 space-y-1.5 bg-red-50/50 dark:bg-red-950/20 rounded-xl p-3 border border-red-100 dark:border-red-900/30">
                  {meta.deviceLabel && (
                    <DetailRow label={t('notifications.security.device')} value={meta.deviceLabel} />
                  )}
                  {meta.locationLabel && (
                    <DetailRow label={t('notifications.security.location')} value={meta.locationLabel} />
                  )}
                  {meta.locationLabel && (
                    <p className="text-[10px] text-brown-400 dark:text-brown-500 italic ml-[78px] -mt-1">
                      {t('notifications.security.locationNote')}
                    </p>
                  )}
                  {meta.ip && (
                    <DetailRow label={t('notifications.security.ip')} value={meta.ip} />
                  )}
                  {meta.timeLocalISO && (
                    <DetailRow
                      label={t('notifications.security.time')}
                      value={formatLocalTime(meta.timeLocalISO, meta.timezone)}
                    />
                  )}
                  {meta.locationNote && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <Icon name="info" className="h-3 w-3 text-brown-400" />
                      <span className="text-[10px] text-brown-400 italic">
                        {meta.locationNote}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <p className="text-xs text-brown-400 dark:text-brown-500 mt-1.5">
                {n.timeAgo ?? formatTime(n.createdAt, t)}
              </p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(n.id); }}
              className="opacity-0 group-hover:opacity-100 p-1 text-brown-300 hover:text-red-500 transition-all rounded"
            >
              <Icon name="x" className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Type-specific action buttons */}
          {isSecurityDevice && (
            <div className="mt-3">
              <button
                className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                onClick={(e) => { e.stopPropagation(); onNavigate(n); }}
              >
                {t('notifications.security.reviewActivity')}
              </button>
            </div>
          )}
          {n.type === 'partner_request' && (
            <div className="mt-3 flex gap-2">
              <button className="px-3 py-1.5 text-xs font-medium bg-brown-600 text-white rounded-lg hover:bg-brown-700 transition-colors"
                onClick={(e) => { e.stopPropagation(); if (onAcceptPartner) onAcceptPartner(n.id, getPartnerId()); }}>{t('notificationsPg.actions.accept')}</button>
              <button className="px-3 py-1.5 text-xs font-medium border border-brown-200 dark:border-white/10 text-brown-700 dark:text-brown-300 rounded-lg hover:bg-brown-50 dark:hover:bg-white/10 transition-colors"
                onClick={(e) => { e.stopPropagation(); if (onDeclinePartner) onDeclinePartner(n.id, getPartnerId()); }}>{t('notificationsPg.actions.decline')}</button>
            </div>
          )}
          {(n.type === 'session_invitation' || n.type === 'session_started') && (
            <div className="mt-3 flex gap-2">
              <button className="px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                onClick={(e) => e.stopPropagation()}>{t('notificationsPg.actions.join')}</button>
              <button className="px-3 py-1.5 text-xs font-medium border border-brown-200 dark:border-white/10 text-brown-700 dark:text-brown-300 rounded-lg hover:bg-brown-50 dark:hover:bg-white/10 transition-colors"
                onClick={(e) => e.stopPropagation()}>{t('notificationsPg.actions.view')}</button>
            </div>
          )}
          {n.type === 'message_received' && (
            <div className="mt-3">
              <button className="px-3 py-1.5 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                onClick={(e) => e.stopPropagation()}>{t('notificationsPg.actions.openChat')}</button>
            </div>
          )}
          {(n.type === 'room_join' || n.type === 'room_call' || n.type === 'room_joined') && (
            <div className="mt-3">
              <button className="px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                onClick={(e) => { e.stopPropagation(); onNavigate(n); }}>{t('notifications.roomJoinAction') || 'Join Room'}</button>
            </div>
          )}
        </div>

        {!n.isRead && (
          <div className="flex-shrink-0 w-2 h-2 rounded-full bg-brown-500 mt-2" />
        )}
      </div>
    </motion.div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const Notifications: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const TAB_PARAM = 'ntab';
  const tab = (searchParams.get(TAB_PARAM) as Tab) || 'all';

  const setTab = (id: Tab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(TAB_PARAM, id);
      return next;
    }, { replace: true });
  };

  const { showSuccess, showError } = useToast();
  const queryClient = useQueryClient();

  useScrollPersistence(`/notifications?${TAB_PARAM}=${tab}`);
  const loaderRef = useRef<HTMLDivElement>(null);

  // Per-category counts from the backend
  const { data: categoryCounts } = useNotificationCounts();
  const counts = useMemo(() => categoryCounts || {
    unread: 0, social: 0, sessions: 0, messages: 0, activity: 0, security: 0
  }, [categoryCounts]);

  // "All" count = sum of category tabs only (excludes "unread" to avoid inflation)
  const allCount = useMemo(() => {
    return (
      Number(counts.social || 0) +
      Number(counts.sessions || 0) +
      Number(counts.messages || 0) +
      Number(counts.activity || 0) +
      Number(counts.security || 0)
    );
  }, [counts]);

  const getCount = (id: Tab) => (id === 'all' ? allCount : (counts as Record<string, number>)[id] || 0);

  // Filters for useNotifications
  const currentFilters = useMemo(() => {
    const filters: Record<string, unknown> = {};
    if (tab === 'unread') filters.unread = true;
    else if (TAB_TYPES[tab]) filters.type = TAB_TYPES[tab]!.join(',');
    return filters;
  }, [tab]);

  const {
    data: notificationsData,
    isLoading: loading,
    isFetchingNextPage: loadingMore,
    hasNextPage,
    fetchNextPage,
  } = useNotifications(currentFilters);

  const notifications = useMemo(() =>
    notificationsData?.pages.flatMap(page => (page as { notifications: Notification[] }).notifications) || []
    , [notificationsData]);

  // Unread count for the header badge (true unread)
  const { data: unreadCountData } = useUnreadCount();
  const unreadCount = unreadCountData || 0;

  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markAllReadMutation } = useMarkAllNotificationsRead();
  const { mutateAsync: respondToPartnerMutation } = useRespondToPartnerRequest();
  const { requireVerified } = useRestrictedAction();

  // Infinite scroll observer
  useEffect(() => {
    if (!loaderRef.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !loadingMore) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(loaderRef.current);
    return () => obs.disconnect();
  }, [hasNextPage, loadingMore, fetchNextPage]);

  // Mark as read
  const markAsRead = (id: string) => {
    markRead(id);
  };

  const markAllAsRead = () => {
    markAllReadMutation();
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteNotification(id);
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      queryClient.invalidateQueries({ queryKey: notificationKeys.counts() });
    } catch (err) { console.warn('Delete notification failed:', err); }
  };

  const handleNavigate = (n: Notification) => {
    if (!n.isRead) markAsRead(n.id);
    if (n.type === 'security_new_device_login' || n.type === 'login_recorded') {
      navigate('/dashboard?tab=settings&section=privacy&modal=login-activity');
      return;
    }
    const link = n.data?.url;
    if (link) navigate(link);
  };

  // Handle Accept Partner Request
  const handleAcceptPartner = async (notifId: string, partnerId: string) => {
    const notif = notifications.find(n => n.id === notifId);
    // Use data.partnerRequestId, then entityId, then data.requestId
    const requestId = notif?.data?.partnerRequestId || notif?.data?.requestId || notif?.entityId || partnerId;
    if (!requestId) return;

    if (!requireVerified('acceptPartnerRequests')) return;

    try {
      const res = await respondToPartnerMutation({ requestId, action: 'accept' });
      showSuccess(t('profile.partnerAdded') || 'Partner added successfully!');

      // Mark as read
      markAsRead(notifId);

      // Redirect to messages via dashboard tab
      const convId = (res as { data?: { conversationId?: string }; conversationId?: string })?.data?.conversationId || (res as { conversationId?: string })?.conversationId;
      if (convId) {
        navigate(`/dashboard?tab=messages&chat=${convId}`);
      } else {
        navigate('/dashboard?tab=messages');
      }
    } catch (error: unknown) {
      console.error('Failed to accept partner', error);
      showError((error as Error).message || 'Failed to accept partner request');
    }
  };

  // Handle Decline Partner Request
  const handleDeclinePartner = async (notifId: string, partnerId: string) => {
    const notif = notifications.find((n) => n.id === notifId);
    const requestId = notif?.data?.partnerRequestId || notif?.data?.partnerId || notif?.entityId || partnerId;
    if (!requestId) return;

    if (!requireVerified('rejectPartnerRequests')) return;

    try {
      await respondToPartnerMutation({ requestId, action: 'reject' });
      showSuccess(t('profile.requestDeclined') || 'Request declined');
      try { await apiService.deleteNotification(notifId); } catch (err) { console.warn('Delete notification failed:', err); }
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      queryClient.invalidateQueries({ queryKey: notificationKeys.counts() });
    } catch (error: unknown) {
      console.error('Failed to decline partner', error);
      showError((error as Error).message || 'Failed to decline partner request');
    }
  };

  return (
    <div className="min-h-screen w-full pb-20">
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">

        {/* Header */}
        <div className="page-glass-header flex items-center justify-between gap-3 bg-white/20 dark:bg-brown-900/20 backdrop-blur-md rounded-2xl p-4 sm:p-6 border border-white/40 dark:border-white/10 shadow-sm">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-brown-900 dark:text-brown-100 flex items-center gap-2 truncate">
                🔔 {t('notificationsPg.title')}
                {unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 text-xs font-bold bg-brown-600 text-white rounded-full flex-shrink-0">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </h1>
              {unreadCount > 0 && (
                <p className="text-xs sm:text-sm text-brown-500 dark:text-brown-400">{unreadCount} unread</p>
              )}
            </div>
          </div>

          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="px-3 py-1.5 text-[11px] sm:text-xs font-medium bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all flex-shrink-0 whitespace-nowrap flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <Icon name="check" className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('notificationsPg.markAllRead')}</span>
              <span className="sm:hidden">Mark</span>
            </button>
          )}
        </div>

        {/* Modern Sticky Tab Bar */}
        <div className="sticky top-0 z-20 -mx-4 px-4 py-3 bg-gray-50/80 dark:bg-brown-950/80 backdrop-blur-xl border-b border-brown-100/20 dark:border-white/10 overflow-x-auto scrollbar-hide">
          <div className="flex gap-2 whitespace-nowrap">
            {TABS.map(({ id, labelKey }) => {
              const selected = tab === id;
              const count = getCount(id);

              return (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all border ${selected
                    ? 'bg-brown-600 text-white border-brown-600 shadow-sm shadow-brown-200 dark:shadow-none'
                    : 'bg-white/50 dark:bg-white/5 text-brown-600 dark:text-brown-400 border-brown-100 dark:border-white/5 hover:bg-brown-50 dark:hover:bg-white/10'
                    }`}
                >
                  <span>{t(labelKey)}</span>
                  {count > 0 && (
                    <span className={`min-w-[1.4rem] px-1.5 py-0.5 text-[10px] font-bold rounded-full text-center ${selected
                      ? 'bg-white/20 text-white'
                      : 'bg-brown-100 dark:bg-brown-800 text-brown-600 dark:text-brown-400'
                      }`}>
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* List */}
        <div className="relative min-h-[60vh]">
          {loading && notifications.length > 0 && (
            <div className="absolute inset-x-0 top-0 h-10 pointer-events-none z-10">
              <div className="h-full bg-gradient-to-b from-brown-200/60 to-transparent dark:from-white/10" />
            </div>
          )}
          <DataRegion
            isLoading={loading}
            hasData={notifications.length > 0}
            skeleton={<NotificationsSkeleton />}
            empty={
              <div className="text-center py-12 sm:py-16">
                <div className="text-4xl sm:text-5xl mb-3 sm:mb-4">🔔</div>
                <h3 className="text-base sm:text-lg font-semibold text-brown-700 dark:text-brown-300 mb-1">{t('notificationsPg.noNotifications')}</h3>
              </div>
            }
          >
            <div className="space-y-2 sm:space-y-3">
              <AnimatePresence initial={false}>
                {notifications.map((n) => (
                  <NotifCard
                    key={n.id}
                    n={n}
                    onDelete={handleDelete}
                    onNavigate={handleNavigate}
                    t={t}
                    onAcceptPartner={handleAcceptPartner}
                    onDeclinePartner={handleDeclinePartner}
                  />
                ))}
              </AnimatePresence>

              {/* Infinite scroll loader */}
              <div ref={loaderRef} className="flex justify-center py-4">
                {loadingMore && (
                  <div className="w-6 h-6 rounded-full border-2 border-brown-600 border-t-transparent animate-spin" />
                )}
              </div>
            </div>
          </DataRegion>
        </div>
      </div>
    </div>
  );
};

export default Notifications;