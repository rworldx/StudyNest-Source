import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.context';
import { useLanguage } from '../contexts/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import Icon from './ui/Icon';
import { apiService } from '../services/api';
import { socketService } from '../services/socketService';
import { normalizeNotification } from '../hooks/useNotifications';

interface DropdownNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  severity?: string;
  metadata?: {
    deviceLabel?: string;
    ip?: string;
    locationLabel?: string;
    timeLocalISO?: string;
    timezone?: string;
    streakDays?: number;
    locationNote?: string;
  };
  data?: { url?: string };
  sender?: { username?: string; nickname?: string; profileImage?: string };
}

interface Props {
  onViewAll: () => void;
}

const EMOJI_MAP: Record<string, string> = {
  partner_request: '🤝',
  partner_accepted: '✅',
  partner_rejected: '❌',
  session_invitation: '📅',
  session_started: '🚀',
  session_reminder: '⏰',
  session_cancelled: '🚫',
  message_received: '💬',
  note_liked: '❤️',
  note_commented: '💭',
  comment_reply: '↩️',
  goal_achieved: '🏆',
  streak_milestone: '🔥',
  activity_streak: '🔥',
  weekly_summary: '📊',
  system_announcement: '📢',
  security_alert: '🔒',
  security_new_device_login: '🛡️',
  login_recorded: '🔑',
  room_join: '📹',
  room_call: '📞',
  room_joined: '👥',
  streak_lost: '💔',
  streak_expiry_warning: '⚠️',
};

function timeAgo(iso: string, t: (k: string) => string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return t('notificationsPg.time.justNow');
  if (diff < 3600) return `${Math.floor(diff / 60)}${t('notificationsPg.time.mAgo')}`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}${t('notificationsPg.time.hAgo')}`;
  return `${Math.floor(diff / 86400)}${t('notificationsPg.time.dAgo')}`;
}

const NotificationsDropdown: React.FC<Props> = ({ onViewAll }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { showInfo, showWarning, showSuccess } = useToast();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<DropdownNotification[]>([]);
  const [unreadCount, _setUnreadCount] = useState<number>(() => {
    try { return Number(localStorage.getItem('studynest_unread_count')) || 0; } catch { return 0; }
  });
  const setUnreadCount = useCallback((val: React.SetStateAction<number>) => {
    _setUnreadCount(prev => {
      const next = typeof val === 'function' ? (val as (prev: number) => number)(prev) : val;
      try { localStorage.setItem('studynest_unread_count', String(next)); } catch { /* quota safe */ }
      return next;
    });
  }, []);
  const [loading, setLoading] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number; useMobile: boolean }>({ top: 0, right: 0, useMobile: false });

  // Merge incoming server data with existing local list (preserves socket-delivered items)
  const mergeNotifications = useCallback((incoming: DropdownNotification[]) => {
    setNotifications(prev => {
      const map = new Map<string, DropdownNotification>();
      for (const n of incoming) map.set(n._id || (n as unknown as { id: string }).id, n);
      for (const n of prev) {
        const id = n._id || (n as unknown as { id: string }).id;
        if (!map.has(id)) map.set(id, n);
      }
      return Array.from(map.values())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 15);
    });
  }, []);

  // Initial mount fetch — shows skeleton only when list is empty
  const fetchPreview = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiService.getNotificationPreview();
      setNotifications((data.notifications || []) as unknown as DropdownNotification[]);
      setUnreadCount(data.unreadCount);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  // Silent background refresh — no skeleton, merges with existing items
  const refreshPreview = useCallback(async () => {
    try {
      const data = await apiService.getNotificationPreview();
      mergeNotifications((data.notifications || []) as unknown as DropdownNotification[]);
      setUnreadCount(data.unreadCount);
    } catch {
      // silent
    }
  }, [mergeNotifications, setUnreadCount]);

  // Defer initial fetch to avoid burst-loading on dashboard mount
  useEffect(() => {
    if (!user?.id) return;
    const timer = setTimeout(fetchPreview, 300);
    return () => clearTimeout(timer);
  }, [user?.id, fetchPreview]);

  // Socket listeners — stable refs to avoid re-registration
  useEffect(() => {
    if (!user?.id) return;

    const handleNew = (n: DropdownNotification) => {
      const nid = n._id || (n as unknown as { id: string }).id;
      setNotifications(prev => {
        const deduped = prev.filter(x => (x._id || (x as unknown as { id: string }).id) !== nid);
        return [n, ...deduped].slice(0, 15);
      });
      setUnreadCount(c => c + 1);

      if (n.type === 'login_recorded') {
        showInfo(n.message, { title: n.title, duration: 5000 });
      } else if (
        n.type === 'security_new_device_login' ||
        n.type === 'security_alert' ||
        n.severity === 'warning' ||
        n.severity === 'critical'
      ) {
        showWarning(n.message, { title: n.title, duration: 6000 });
      } else if (n.type === 'activity_streak' || n.type === 'streak_milestone' || n.type === 'goal_achieved') {
        showSuccess(n.message, { title: n.title, duration: 6000 });
      } else if (
        n.type === 'room_call' ||
        n.type === 'partner_request' ||
        n.type === 'partner_accepted' ||
        n.type === 'session_invitation' ||
        n.type === 'session_started' ||
        n.type === 'session_reminder'
      ) {
        showInfo(n.message, { title: n.title, duration: 6000 });
      }

      // Browser system notification — always for security events, background-only for others
      const isSecurityEvent = ['login_recorded', 'security_new_device_login', 'security_alert'].includes(n.type || '');
      if (
        'Notification' in window &&
        Notification.permission === 'granted' &&
        (isSecurityEvent || document.visibilityState !== 'visible')
      ) {
        try {
          new Notification(n.title || 'StudyNest', {
            body: n.message || '',
            icon: '/logo.png',
            tag: `studynest-${nid}`,
          });
        } catch { /* iOS/Safari may throw */ }
      }
    };

    const handleCount = (data: { count: number }) => {
      setUnreadCount(data.count);
    };

    // On socket connect/reconnect, refetch preview to catch notifications
    // that fired before the socket joined the user room (login race condition)
    const handleConnect = () => {
      setTimeout(refreshPreview, 800);
    };

    socketService.on('connect', handleConnect);
    socketService.on('notification_new', handleNew);
    socketService.on('notification:unread_count', handleCount);

    return () => {
      socketService.off('connect', handleConnect);
      socketService.off('notification_new', handleNew);
      socketService.off('notification:unread_count', handleCount);
    };
  }, [user?.id, showInfo, showWarning, showSuccess, setUnreadCount, refreshPreview, t]);

  // Compute position when opening
  const computePosition = useCallback(() => {
    if (!bellRef.current) return;
    const rect = bellRef.current.getBoundingClientRect();
    const isMobile = window.innerWidth < 480;
    setPanelPos({
      top: rect.bottom + 8,
      right: Math.max(12, window.innerWidth - rect.right),
      useMobile: isMobile,
    });
  }, []);

  // Recalculate on scroll/resize while open
  useEffect(() => {
    if (!isOpen) return;
    computePosition();
    const onReposition = () => computePosition();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [isOpen, computePosition]);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        bellRef.current && !bellRef.current.contains(target) &&
        panelRef.current && !panelRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  // Silent refresh when dropdown opens (cached items show instantly)
  useEffect(() => {
    if (isOpen) refreshPreview();
  }, [isOpen, refreshPreview]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen]);

  const toggleOpen = () => {
    if (!isOpen) computePosition();
    setIsOpen(o => !o);
  };

  const markAllRead = async () => {
    const prevNotifs = notifications;
    const prevCount = unreadCount;
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await apiService.markAllNotificationsAsRead();
    } catch {
      setNotifications(prevNotifs);
      setUnreadCount(prevCount);
    }
  };

  const handleItemClick = async (n: DropdownNotification) => {
    if (!n.isRead) {
      setNotifications(prev => prev.map(x => x._id === n._id ? { ...x, isRead: true } : x));
      setUnreadCount(c => Math.max(0, c - 1));
      apiService.markNotificationAsRead(n._id).catch(() => {});
    }
    setIsOpen(false);

    if (n.type === 'security_new_device_login' || n.type === 'login_recorded') {
      navigate('/dashboard?tab=settings&section=privacy&modal=login-activity');
    } else if (n.data?.url) {
      navigate(n.data.url);
    } else {
      onViewAll();
    }
  };

  const handleViewAll = () => {
    setIsOpen(false);
    onViewAll();
  };

  const dropdownPanel = (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Invisible backdrop for mobile */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 sm:hidden"
            style={{ zIndex: 9998 }}
            onClick={() => setIsOpen(false)}
          />

          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed rounded-2xl overflow-hidden"
            style={{
              zIndex: 9999,
              top: panelPos.top,
              ...(panelPos.useMobile
                ? { left: 12, right: 12, maxWidth: 420, margin: '0 auto' }
                : { right: panelPos.right, width: 380 }
              ),
              maxHeight: 'min(70vh, 560px)',
              background: 'rgba(255, 255, 255, 0.82)',
              backdropFilter: 'blur(40px) saturate(180%)',
              WebkitBackdropFilter: 'blur(40px) saturate(180%)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              boxShadow: '0 12px 48px rgba(0, 0, 0, 0.14), 0 2px 16px rgba(0, 0, 0, 0.06)',
            }}
          >
            <div className="dark:bg-brown-900/90 dark:border dark:border-white/10 rounded-2xl flex flex-col" style={{ maxHeight: 'min(70vh, 560px)' }}>
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-brown-200/40 dark:border-white/10 flex-shrink-0">
                <h3 className="text-sm font-bold text-brown-900 dark:text-white flex items-center gap-2">
                  {t('notifications.title')}
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 text-[10px] font-bold bg-red-500 text-white rounded-full">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </h3>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors active:scale-95"
                  >
                    {t('notificationsPg.markAllRead')}
                  </button>
                )}
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
                {loading && notifications.length === 0 ? (
                  <div className="space-y-3 p-4">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="animate-pulse flex gap-3">
                        <div className="w-10 h-10 rounded-full bg-brown-200 dark:bg-brown-700 flex-shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 bg-brown-200 dark:bg-brown-700 rounded w-3/4" />
                          <div className="h-3 bg-brown-200 dark:bg-brown-700 rounded w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="py-12 text-center">
                    <div className="text-3xl mb-2">🔔</div>
                    <p className="text-sm text-brown-500 dark:text-brown-400">
                      {t('notificationsPg.noNotifications')}
                    </p>
                  </div>
                ) : (
                  <div>
                    {notifications.map(n => normalizeNotification(n as unknown as Parameters<typeof normalizeNotification>[0])).filter(Boolean).map((n) => {
                      if (!n) return null;
                      const actor = (n as { actor?: { nickname?: string; username?: string; profileImage?: string } }).actor;
                      const actorName = actor?.nickname || actor?.username || 'StudyNest';

                      return (
                        <button
                          key={(n as { id: string }).id}
                          onClick={() => handleItemClick(n as DropdownNotification)}
                          className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-brown-100/60 dark:hover:bg-white/5 transition-colors border-b border-brown-100/40 dark:border-white/5 last:border-b-0 ${
                            !n.isRead ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''
                          }`}
                        >
                          <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center overflow-hidden ${
                            n.type === 'security_new_device_login' || n.type === 'login_recorded'
                              ? 'bg-red-100 dark:bg-red-900/30'
                              : n.type === 'activity_streak' || n.type === 'streak_milestone'
                                ? 'bg-amber-100 dark:bg-amber-900/30'
                                : 'bg-brown-100 dark:bg-brown-800/50'
                          }`}>
                            {actor?.profileImage ? (
                              <img src={actor.profileImage} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-lg">{EMOJI_MAP[n.type] || '🔔'}</span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className={`text-[13px] leading-snug line-clamp-1 ${
                              !n.isRead
                                ? 'font-semibold text-brown-900 dark:text-white'
                                : 'font-medium text-brown-700 dark:text-brown-300'
                            }`}>
                              {n.title}
                            </p>
                            <p className="text-xs text-brown-500 dark:text-brown-400 line-clamp-2 mt-0.5">
                              {(n.type === 'security_new_device_login' || n.type === 'login_recorded') && n.metadata?.deviceLabel
                                ? `${n.metadata.deviceLabel} · ${n.metadata.locationLabel || ''}`
                                : n.message
                              }
                            </p>
                            <p className="text-[11px] text-brown-400 dark:text-brown-500 mt-1">
                              {timeAgo(n.createdAt as string, t)} • {actorName}
                            </p>
                          </div>

                          {!n.isRead && (
                            <div className="flex-shrink-0 w-2 h-2 rounded-full bg-blue-500 mt-2" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="border-t border-brown-200/40 dark:border-white/10 px-4 py-2.5 flex-shrink-0">
                <button
                  onClick={handleViewAll}
                  className="w-full text-center text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors py-1 active:scale-95"
                >
                  {t('notifications.dropdown.viewAll')}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {/* Bell button */}
      <button
        ref={bellRef}
        onClick={toggleOpen}
        className="relative p-2 text-brown-700 dark:text-white/80 hover:text-brown-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-all active:scale-95"
        title={t('notifications.title')}
        aria-label={t('notifications.title')}
        aria-expanded={isOpen}
      >
        <Icon name="bell" className="h-5 w-5 sm:h-6 sm:w-6" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-500 rounded-full ring-2 ring-white dark:ring-brown-900">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Portal-rendered dropdown — never clipped by parent overflow */}
      {createPortal(dropdownPanel, document.body)}
    </>
  );
};

export default NotificationsDropdown;
