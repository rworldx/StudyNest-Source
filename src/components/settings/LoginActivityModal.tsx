import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import { apiService } from '../../services/api';
import { ModalShell } from '../common/ModalShell';

interface Session {
    _id: string;
    deviceId?: string;
    device: {
        browser: string;
        os: string;
        deviceType: string;
        deviceName?: string;
    };
    location: {
        ipAddress?: string; // fallback
        country: string;
        city: string;
        region: string;
    };
    ipAddress: string;
    lastActiveAt: string;
    createdAt: string;
    isCurrent: boolean;
    isTrusted: boolean;
}

interface LoginActivityModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const LoginActivityModal: React.FC<LoginActivityModalProps> = ({ isOpen, onClose }) => {
    const { t } = useLanguage();
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [terminating, setTerminating] = useState<string | null>(null);

    const fetchSessions = useCallback(async () => {
        setLoading(true);
        try {
            const data = await apiService.getLoginSessions();
            setSessions(data as Session[]);
        } catch (err: unknown) {
            setError((err as Error).message || 'Failed to fetch sessions');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) {
            fetchSessions();
        }
    }, [isOpen, fetchSessions]);

    const handleTerminate = async (sessionId: string) => {
        if (!window.confirm(t('loginActivity.terminateConfirm'))) return;

        setTerminating(sessionId);
        try {
            await apiService.terminateSession(sessionId);
            setSessions(sessions.filter(s => s._id !== sessionId));
        } catch (err: unknown) {
            alert((err as Error).message || t('loginActivity.terminateFailed'));
        } finally {
            setTerminating(null);
        }
    };

    const handleTerminateOthers = async () => {
        if (!window.confirm(t('loginActivity.logoutAll'))) return;

        setLoading(true);
        try {
            await apiService.terminateOtherSessions();
            setSessions(sessions.filter(s => s.isCurrent));
        } catch (err: unknown) {
            alert((err as Error).message || t('loginActivity.logoutOthersFailed'));
        } finally {
            setLoading(false);
        }
    };

    const handleToggleTrust = async (sessionId: string) => {
        try {
            const isTrusted = await apiService.toggleSessionTrust(sessionId);
            setSessions(sessions.map(s => s._id === sessionId ? { ...s, isTrusted } : s));
        } catch (err: unknown) {
            alert((err as Error).message || 'Failed to update trust status');
        }
    };

    const isRecentlyActive = (lastActiveAt: string) => {
        const diff = (Date.now() - new Date(lastActiveAt).getTime()) / 1000;
        return diff < 15 * 60; // 15 minutes
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleString(document.documentElement.lang || 'en-US', {
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short'
        });
    };

    const getRelativeTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffInSeconds < 60) return t('time.justNow') || 'Just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return `${Math.floor(diffInSeconds / 86400)}d ago`;
    };

    const formatDeviceName = (os: string, browser: string, type: string) => {
        const cleanOsName = (() => {
            if (os.includes('Mac')) return 'Mac';
            if (os.includes('Windows')) return 'Windows PC';
            if (os.includes('iOS')) return 'iPhone';
            if (os.includes('Android')) return 'Android Phone';
            if (os.includes('Linux')) return 'Linux PC';
            return os;
        })();

        const layoutType = (() => {
            if (type === 'desktop') return 'Web Browser';
            if (type === 'mobile') return 'Mobile Device';
            if (type === 'tablet') return 'Tablet';
            return 'Device';
        })();

        if (browser === 'Unknown Browser') {
            return `${cleanOsName} — ${layoutType}`;
        }
        return `${cleanOsName} ${browser} — ${layoutType}`;
    };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('loginActivity.title')}
      maxWidth="max-w-2xl"
    >
      <div className="flex flex-col h-full max-h-[80vh]">
        {/* Description Header */}
        <div className="mb-6 flex items-start gap-4">
          <div className="w-12 h-12 bg-brown-100 dark:bg-brown-800 rounded-2xl flex items-center justify-center text-brown-600 dark:text-brown-400 shrink-0">
            <Icon name="shield" className="w-6 h-6" />
          </div>
          <p className="text-sm text-brown-500 dark:text-brown-400 mt-1">
            {t('loginActivity.description')}
          </p>
        </div>

        {/* Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto min-h-0 space-y-4 pr-1 custom-scrollbar">
          {loading && sessions.length === 0 ? (
            <div className="py-12 flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-brown-200 dark:border-brown-800 border-t-brown-600 rounded-full animate-spin" />
              <p className="text-brown-500 dark:text-brown-400 text-sm font-medium">{t('common.processing')}</p>
            </div>
          ) : error ? (
            <div className="py-12 text-center text-red-500 bg-red-50 dark:bg-red-900/10 rounded-2xl border border-red-100 dark:border-red-900/20">
              {error}
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-12 text-center bg-brown-50/50 dark:bg-white/5 rounded-3xl border-2 border-dashed border-brown-100 dark:border-white/5">
              <Icon name="no-symbol" className="w-12 h-12 text-brown-200 dark:text-white/10 mx-auto mb-4" />
              <p className="text-brown-500 dark:text-white/40 font-medium">{t('loginActivity.noSessions')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {sessions
                .filter(Boolean)
                .reduce((acc: Session[], current) => {
                  let existingIdx = -1;
                  if (current.deviceId) {
                    existingIdx = acc.findIndex(s => s.deviceId === current.deviceId);
                  } else {
                    const identifier = `${current.device.os}-${current.device.browser}`;
                    existingIdx = acc.findIndex(s => !s.deviceId && `${s.device?.os}-${s.device?.browser}` === identifier);
                  }
                  if (existingIdx === -1) {
                    acc.push(current);
                  } else {
                    const existing = acc[existingIdx];
                    if (current.isCurrent || (!existing.isCurrent && new Date(current.lastActiveAt).getTime() > new Date(existing.lastActiveAt).getTime())) {
                      acc[existingIdx] = current;
                    }
                  }
                  return acc;
                }, [])
                .sort((a, b) => {
                  if (a.isCurrent) return -1;
                  if (b.isCurrent) return 1;
                  return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
                })
                .map((session) => {
                  const device = session.device || {
                    deviceType: 'desktop',
                    deviceName: 'Unknown Device',
                    os: 'Unknown OS',
                    browser: 'Unknown Browser'
                  };
                  const location = session.location || {
                    city: 'Unknown',
                    country: 'Unknown'
                  };

                  return (
                    <div
                      key={session._id}
                      className={`p-5 rounded-3xl border-2 transition-all ${session.isCurrent
                        ? 'bg-brown-50/50 dark:bg-brown-800/20 border-brown-200 dark:border-brown-700 ring-2 ring-brown-500/10'
                        : 'bg-white dark:bg-brown-800/10 border-brown-50 dark:border-white/5 hover:border-brown-200 dark:hover:border-white/10'
                        }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className={`flex gap-4 flex-row text-left`}>
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${session.isCurrent ? 'bg-brown-600 text-white shadow-lg shadow-brown-600/30' : 'bg-brown-100 dark:bg-brown-800 text-brown-500'
                            }`}>
                            <Icon
                              name={device.deviceType?.toLowerCase() === 'mobile' ? 'phone' : 'desktop'}
                              className="w-7 h-7"
                            />
                          </div>
                          <div className="space-y-1.5 overflow-hidden">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-bold text-brown-900 dark:text-brown-100">
                                {formatDeviceName(device.os, device.browser, device.deviceType)}
                              </h4>
                              <div className="flex gap-1.5 flex-wrap">
                                {session.isCurrent && (
                                  <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                                    ⭐ {t('loginActivity.thisDevice')}
                                  </span>
                                )}
                                {isRecentlyActive(session.lastActiveAt) && (
                                  <span className="px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                    {t('loginActivity.activeNow')}
                                  </span>
                                )}
                                {session.isTrusted && (
                                  <span className="px-2 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-500 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                                    <Icon name="star" className="w-3 h-3 fill-current" />
                                    {t('loginActivity.trusted') || 'Trusted'}
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-sm text-brown-600 dark:text-brown-400 flex items-center gap-1.5 font-medium">
                              <Icon name="map-pin" className="w-4 h-4 opacity-70" />
                              {location.city}, {location.country} <span className="opacity-30">•</span> <span className="font-mono text-[11px] bg-brown-100 dark:bg-white/10 px-1.5 py-0.5 rounded-md">{session.ipAddress || 'Unknown IP'}</span>
                            </p>
                            <div className="mt-3 space-y-2 p-3 bg-brown-50/50 dark:bg-white/5 rounded-2xl">
                              <p className="text-[11px] text-brown-500 dark:text-brown-400 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 opacity-80 uppercase tracking-tighter font-bold">
                                  <Icon name="clock" className="w-3.5 h-3.5" />
                                  Last active
                                </span>
                                <span className="font-bold text-brown-700 dark:text-brown-200">
                                  {getRelativeTime(session.lastActiveAt)}
                                </span>
                              </p>
                              <p className="text-[11px] text-brown-500 dark:text-brown-400 flex items-center justify-between">
                                <span className="flex items-center gap-1.5 opacity-80 uppercase tracking-tighter font-bold">
                                  <Icon name="shield" className="w-3.5 h-3.5" />
                                  Signed in
                                </span>
                                <span className="font-bold text-brown-700 dark:text-brown-200">
                                  {formatTime(session.createdAt || session.lastActiveAt)}
                                </span>
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className={`flex items-center gap-2 flex-row self-start`}>
                          {!session.isTrusted && (
                            <button
                              onClick={() => handleToggleTrust(session._id)}
                              className="w-10 h-10 rounded-2xl text-brown-400 hover:bg-brown-100 dark:hover:bg-white/10 transition-all flex items-center justify-center"
                              title={t('loginActivity.trustDevice')}
                            >
                              <Icon name="star" className="w-5 h-5" />
                            </button>
                          )}

                          {!session.isCurrent && (
                            <button
                              onClick={() => handleTerminate(session._id)}
                              disabled={terminating === session._id}
                              className="w-10 h-10 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-2xl transition-all disabled:opacity-50 flex items-center justify-center"
                            >
                              {terminating === session._id ? (
                                <div className="w-5 h-5 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Icon name="trash" className="w-5 h-5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Footer (Fixed) */}
        <div className="mt-8 p-5 bg-brown-50/50 dark:bg-white/5 rounded-3xl space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-brown-500 dark:text-brown-400 leading-relaxed font-medium text-center sm:text-left">
              {t('settings.loginActivityDesc') || "If you don't recognize a device, sign out from it immediately and change your password."}
            </p>
            {sessions.filter(s => !s.isCurrent).length > 0 && (
              <button
                onClick={handleTerminateOthers}
                disabled={loading}
                className="w-full sm:w-auto px-6 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-2xl transition-all shadow-lg shadow-red-500/20 active:scale-95 disabled:opacity-50 shrink-0"
              >
                {t('loginActivity.logoutOthers')}
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

export default LoginActivityModal;
