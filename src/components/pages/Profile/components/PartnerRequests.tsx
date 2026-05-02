import React from 'react';
import Icon from '../../../ui/Icon';
import { PartnerRequest } from '../../../../types';

interface PartnerRequestsProps {
  partnerRequests: PartnerRequest[];
  isRequestsLoading: boolean;
  actingRequestId: string | null;
  handleAcceptRequest: (requestId: string) => void;
  handleRejectRequest: (requestId: string) => void;
  t: (key: string) => string;
}

function timeAgo(dateStr: string, t: (key: string) => string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return t('common.now') || 'Just now';
  if (diffMin < 60) return `${diffMin}m ${t('common.ago') || 'ago'}`;
  if (diffHr < 24) return `${diffHr}h ${t('common.ago') || 'ago'}`;
  if (diffDay < 7) return `${diffDay}d ${t('common.ago') || 'ago'}`;

  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' ' + date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true });
}

const PartnerRequests: React.FC<PartnerRequestsProps> = ({ partnerRequests, isRequestsLoading, actingRequestId, handleAcceptRequest, handleRejectRequest, t }) => (
  <div className="space-y-6">
    <div className="glass-element glass-themed rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl font-bold text-brown-900 dark:text-brown-100">{t('profile.partnerRequests')}</h3>
          <p className="text-sm text-brown-600 dark:text-brown-400 mt-1">
            {partnerRequests.length} {partnerRequests.length === 1 ? (t('partners.requestSingular') || 'request') : (t('partners.requestPlural') || 'requests')} {t('partners.pending') || 'pending'}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-brown-100 dark:bg-brown-800/50">
          <Icon name="envelope" className="h-6 w-6 text-brown-600 dark:text-brown-400" />
        </div>
      </div>

      {isRequestsLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brown-600 mx-auto"></div>
          <p className="text-brown-600 dark:text-brown-400 mt-4">{t('common.loading')}</p>
        </div>
      ) : partnerRequests.length > 0 ? (
        <div className="space-y-3">
          {partnerRequests.map((request: PartnerRequest) => {
            const isActing = actingRequestId === request.id;
            return (
              <div
                key={request.id}
                className="group relative rounded-2xl border border-brown-200/60 dark:border-brown-700/60 bg-white/80 dark:bg-brown-900/40 backdrop-blur-sm hover:border-brown-300 dark:hover:border-brown-600 hover:shadow-md transition-all duration-200 p-4"
              >
                <div className="flex items-center gap-4">
                  {/* Avatar */}
                  <div className="relative flex-shrink-0">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 text-white flex items-center justify-center overflow-hidden font-semibold text-base ring-2 ring-white/50 dark:ring-brown-700/50 shadow-sm">
                      {request.senderAvatar || request.fromUserAvatar ? (
                        <img src={(request.senderAvatar || request.fromUserAvatar) as string} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (request.senderName || request.fromUserName || 'U').charAt(0).toUpperCase()
                      )}
                    </div>
                    {request.senderIsOnline && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-green-500 ring-2 ring-white dark:ring-brown-900" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-brown-900 dark:text-brown-100 truncate text-sm">
                        {request.senderName || request.fromUserName || 'User'}
                      </h4>
                      {(request.matchPercentage || 0) > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-green-500/10 text-[10px] font-bold text-green-600 dark:text-green-400 flex-shrink-0">
                          {request.matchPercentage}%
                        </span>
                      )}
                    </div>
                    {request.senderUsername && request.senderUsername !== 'username' && request.senderUsername !== '@username' && (
                      <p className="text-xs text-brown-500 dark:text-brown-400 truncate">
                        @{request.senderUsername.replace('@', '')}
                      </p>
                    )}
                    <span className="text-[11px] text-brown-400 dark:text-brown-500 mt-0.5 block">
                      {timeAgo(request.createdAt || request.timestamp, t)}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleAcceptRequest(request.id); }}
                      disabled={isActing}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brown-700 hover:bg-brown-800 dark:bg-brown-600 dark:hover:bg-brown-500 text-white text-xs font-bold transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isActing ? (
                        <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
                      ) : (
                        <>
                          <Icon name="check" className="h-3.5 w-3.5" />
                          {t('partners.accept')}
                        </>
                      )}
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRejectRequest(request.id); }}
                      disabled={isActing}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-brown-300 dark:border-brown-600 hover:border-red-400 dark:hover:border-red-500 hover:bg-red-50/50 dark:hover:bg-red-900/10 text-brown-600 dark:text-brown-400 hover:text-red-600 dark:hover:text-red-400 text-xs font-bold transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isActing ? (
                        <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-brown-500 border-t-transparent" />
                      ) : (
                        <>
                          <Icon name="x" className="h-3.5 w-3.5" />
                          {t('partners.reject')}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12 rounded-xl bg-brown-50 dark:bg-brown-900/20 border-2 border-dashed border-brown-300 dark:border-brown-700">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-brown-100 dark:bg-brown-800 mb-4">
            <Icon name="user-plus" className="h-8 w-8 text-brown-600 dark:text-brown-400" />
          </div>
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-2">{t('profile.noPartnerRequests')}</h3>
          <p className="text-brown-600 dark:text-brown-400 max-w-sm mx-auto">{t('profile.noPartnerRequestsDesc')}</p>
        </div>
      )}
    </div>
  </div>
);

export default PartnerRequests;
