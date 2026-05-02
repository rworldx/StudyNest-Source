import React from 'react';
import Icon from '../../../ui/Icon';
import PortalDropdown from '../../../ui/PortalDropdown';
import { apiService } from '../../../../services/api';
import { ProfileUser } from '../types';

interface UserProfileActionsProps {
  profile: ProfileUser;
  isSelf: boolean;
  isPartner: boolean;
  isBlockedByMe: boolean;
  currentRelationshipStatus: string | null;
  actionLoading: string | null;
  showSecondaryActions: boolean;
  setShowSecondaryActions: (v: boolean) => void;
  moreButtonRef: React.RefObject<HTMLButtonElement | null>;
  handleAction: (action: string, fn: () => Promise<unknown>) => void;
  navigate: (path: string) => void;
  trackAction: (action: string) => void;
  requireVerified: (action: string) => boolean;
  setShowReportModal: (v: boolean) => void;
  t: (key: string) => string;
}

const SecondaryActionsMenu: React.FC<{
  profile: ProfileUser;
  showSecondaryActions: boolean;
  setShowSecondaryActions: (v: boolean) => void;
  moreButtonRef: React.RefObject<HTMLButtonElement | null>;
  handleAction: (action: string, fn: () => Promise<unknown>) => void;
  trackAction: (action: string) => void;
  setShowReportModal: (v: boolean) => void;
  showRemovePartner?: boolean;
  requireVerified?: (action: string) => boolean;
  t: (key: string) => string;
}> = ({ profile, showSecondaryActions, setShowSecondaryActions, moreButtonRef, handleAction, trackAction, setShowReportModal, showRemovePartner, requireVerified, t }) => (
  <div className="relative secondary-actions-dropdown">
    <button
      ref={moreButtonRef}
      onClick={() => setShowSecondaryActions(!showSecondaryActions)}
      className="p-2 h-full border-2 border-brown-300 dark:border-brown-600 text-brown-700 dark:text-brown-300 rounded-lg hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors flex items-center justify-center"
      title="More options"
    >
      <Icon name="ellipsis-h" className="h-5 w-5" />
    </button>
    <PortalDropdown
      triggerRef={moreButtonRef}
      isOpen={showSecondaryActions}
      onClose={() => setShowSecondaryActions(false)}
    >
      {showRemovePartner && (
        <button
          onClick={() => {
            setShowSecondaryActions(false);
            if (requireVerified && !requireVerified('removePartner')) return;
            handleAction('remove', async () => {
              await apiService.removePartner(profile.id as string);
            });
          }}
          className="w-full text-left px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 transition-colors"
        >
          <Icon name="user-minus" className="h-4 w-4" />
          {t('profile.removePartner')}
        </button>
      )}
      <button
        onClick={() => {
          setShowSecondaryActions(false);
          handleAction('block', async () => {
            await apiService.blockUser(profile.id as string);
          });
        }}
        className={`w-full text-left px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 ${showRemovePartner ? 'border-t border-brown-100 dark:border-brown-800' : ''} transition-colors`}
      >
        <Icon name="shield" className="h-4 w-4" />
        {t('profile.blockUser')}
      </button>
      <button
        onClick={() => {
          setShowSecondaryActions(false);
          if (requireVerified && !requireVerified('reportUser')) return;
          trackAction('report_user');
          setShowReportModal(true);
        }}
        className="w-full text-left px-4 py-3 text-sm text-brown-700 dark:text-brown-300 hover:bg-brown-50 dark:hover:bg-brown-800 flex items-center gap-2 border-t border-brown-100 dark:border-brown-800 transition-colors"
      >
        <Icon name="flag" className="h-4 w-4" />
        {t('profile.reportUser')}
      </button>
    </PortalDropdown>
  </div>
);

const UserProfileActions: React.FC<UserProfileActionsProps> = ({
  profile,
  isSelf,
  isPartner,
  isBlockedByMe,
  currentRelationshipStatus,
  actionLoading,
  showSecondaryActions,
  setShowSecondaryActions,
  moreButtonRef,
  handleAction,
  navigate,
  trackAction,
  requireVerified,
  setShowReportModal,
  t,
}) => {
  if (isSelf) {
    return (
      <div className="mt-4 pt-4 border-t border-brown-200 dark:border-brown-700">
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => navigate('/dashboard?tab=profile')}
            className="flex-1 px-4 py-2 bg-brown-600 text-white rounded-lg hover:bg-brown-700 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Icon name="pencil" className="h-4 w-4" /> {t('settings.editProfile') || 'Edit Profile'}
          </button>
          <button
            onClick={() => navigate('/dashboard?tab=settings')}
            className="px-4 py-2 border-2 border-brown-300 dark:border-brown-600 text-brown-700 dark:text-brown-300 rounded-lg hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors flex items-center justify-center"
          >
            <Icon name="cog" className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 pt-4 border-t border-brown-200 dark:border-brown-700">
      <div className="flex flex-wrap gap-3">
        {isPartner ? (
          <>
            <button
              onClick={() => {
                trackAction('open_chat');
                navigate('/dashboard?tab=messages');
              }}
              disabled={actionLoading !== null}
              className="flex-1 px-4 py-2 bg-brown-600 text-white rounded-lg hover:bg-brown-700 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors relative"
            >
              <Icon name="chat" className="h-4 w-4" /> {t('profile.message')}
            </button>
            <SecondaryActionsMenu
              profile={profile}
              showSecondaryActions={showSecondaryActions}
              setShowSecondaryActions={setShowSecondaryActions}
              moreButtonRef={moreButtonRef}
              handleAction={handleAction}
              trackAction={trackAction}
              setShowReportModal={setShowReportModal}
              showRemovePartner
              requireVerified={requireVerified}
              t={t}
            />
          </>
        ) : currentRelationshipStatus === 'pending_sent' ? (
          <>
            <button
              onClick={() => {
                if (!requireVerified('cancelPartnerRequest')) return;
                handleAction('cancel_request', async () => {
                  await apiService.cancelPartnerRequest(profile.id as string);
                  trackAction('cancel_partner_request');
                });
              }}
              disabled={actionLoading !== null}
              className="flex-1 px-4 py-2 border-2 border-brown-600 dark:border-brown-400 text-brown-600 dark:text-brown-400 rounded-lg hover:bg-brown-50 dark:hover:bg-brown-800 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {actionLoading === 'cancel_request' ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brown-600"></div>
              ) : (
                <Icon name="x" className="h-4 w-4" />
              )}
              {t('profile.cancelPartnerRequest') || 'Cancel Request'}
            </button>
            <SecondaryActionsMenu
              profile={profile}
              showSecondaryActions={showSecondaryActions}
              setShowSecondaryActions={setShowSecondaryActions}
              moreButtonRef={moreButtonRef}
              handleAction={handleAction}
              trackAction={trackAction}
              setShowReportModal={setShowReportModal}
              t={t}
            />
          </>
        ) : currentRelationshipStatus === 'pending_received' ? (
          <div className="flex w-full gap-2">
            <button
              onClick={() => {
                if (!requireVerified('acceptPartner')) return;
                handleAction('accept', async () => {
                  const requestId = (profile.partnerRequestId || profile.id) as string;
                  const response = await apiService.respondToPartnerRequest(requestId, 'accept');
                  trackAction('accept_partner_request');
                  return response;
                });
              }}
              disabled={actionLoading !== null}
              className="flex-1 px-4 py-2.5 bg-brown-700 hover:bg-brown-800 dark:bg-brown-600 dark:hover:bg-brown-500 text-white rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-all duration-200 hover:shadow-md active:scale-[0.97] font-bold text-sm"
            >
              {actionLoading === 'accept' ? (
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
              ) : (
                <Icon name="check" className="h-4 w-4" />
              )}
              {t('profile.acceptPartnerRequest') || 'Accept'}
            </button>
            <button
              onClick={() => {
                if (!requireVerified('rejectPartner')) return;
                handleAction('reject', async () => {
                  const requestId = (profile.partnerRequestId || profile.id) as string;
                  const response = await apiService.respondToPartnerRequest(requestId, 'reject');
                  trackAction('reject_partner_request');
                  return response;
                });
              }}
              disabled={actionLoading !== null}
              className="px-4 py-2.5 border border-brown-300 dark:border-brown-600 hover:border-red-400 dark:hover:border-red-500 hover:bg-red-50/50 dark:hover:bg-red-900/10 text-brown-600 dark:text-brown-400 hover:text-red-600 dark:hover:text-red-400 rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.97] font-bold text-sm"
            >
              {actionLoading === 'reject' ? (
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-brown-500 border-t-transparent"></div>
              ) : (
                <Icon name="x" className="h-4 w-4" />
              )}
              {t('profile.rejectPartnerRequest') || 'Decline'}
            </button>
            <SecondaryActionsMenu
              profile={profile}
              showSecondaryActions={showSecondaryActions}
              setShowSecondaryActions={setShowSecondaryActions}
              moreButtonRef={moreButtonRef}
              handleAction={handleAction}
              trackAction={trackAction}
              setShowReportModal={setShowReportModal}
              t={t}
            />
          </div>
        ) : isBlockedByMe ? (
          <button
            onClick={() => handleAction('unblock', async () => {
              await apiService.unblockUser(profile.id as string);
              trackAction('unblock_user');
            })}
            disabled={actionLoading !== null}
            className="flex-1 px-4 py-2 border-2 border-brown-600 dark:border-brown-400 text-brown-600 dark:text-brown-400 rounded-lg hover:bg-brown-50 dark:hover:bg-brown-800 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
          >
            {actionLoading === 'unblock' ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brown-600"></div>
            ) : (
              <Icon name="check" className="h-4 w-4" />
            )}
            {t('profile.unblockUser') || 'Unblock'}
          </button>
        ) : (
          <>
            <button
              onClick={() => {
                if (!requireVerified('addPartner')) return;
                handleAction('send_request', async () => {
                  await apiService.sendPartnerRequest(profile.id as string);
                  trackAction('send_partner_request');
                });
              }}
              disabled={actionLoading !== null}
              className="flex-1 px-4 py-2 bg-brown-600 text-white rounded-lg hover:bg-brown-700 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
            >
              {actionLoading === 'send_request' ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <Icon name="user-plus" className="h-4 w-4" />
              )}
              {t('profile.addPartner') || 'Add Partner'}
            </button>
            <SecondaryActionsMenu
              profile={profile}
              showSecondaryActions={showSecondaryActions}
              setShowSecondaryActions={setShowSecondaryActions}
              moreButtonRef={moreButtonRef}
              handleAction={handleAction}
              trackAction={trackAction}
              setShowReportModal={setShowReportModal}
              t={t}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default UserProfileActions;
