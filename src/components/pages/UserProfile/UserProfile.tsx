import React from 'react';
import { ProfileHeaderSkeleton, NoteSkeleton } from '../../common/Skeletons';
import SEO from '../../common/SEO';
import { useUserProfileData } from './hooks/useUserProfileData';
import UserProfileCard from './components/UserProfileCard';
import UserProfileActions from './components/UserProfileActions';
import UserProfileInfo from './components/UserProfileInfo';
import ReportUserModal from './components/ReportUserModal';
import { UserProfileProps } from './types';

const UserProfile: React.FC<UserProfileProps> = ({ userId: propUserId, username: propUsername }) => {
  const data = useUserProfileData(propUserId, propUsername);

  if (data.isLoading) {
    return (
      <div className="min-h-screen bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <ProfileHeaderSkeleton />
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <NoteSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (data.error || !data.profile) {
    return (
      <div className="min-h-screen bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 p-6 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">Failed to load profile</p>
          <button onClick={() => data.refetch()} className="px-4 py-2 bg-brown-600 text-white rounded-lg hover:bg-brown-700">Try Again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 p-6" style={{ paddingBottom: 'calc(var(--sn-bottom-nav-h, 96px) + env(safe-area-inset-bottom) + 1.5rem)' }}>
      <SEO title={data.profile ? `${data.profile.nickname} (@${data.profile.username})` : data.t('nav.profile')} />
      <div className="max-w-3xl mx-auto">
        <UserProfileCard
          profile={data.profile}
          isSelf={data.isSelf}
          isPrivateAccount={data.isPrivateAccount}
          isPartner={data.isPartner}
          canViewFullProfile={data.canViewFullProfile}
          showOnlineStatus={data.showOnlineStatus}
          showEmail={data.showEmail}
          showPhone={data.showPhone}
          t={data.t}
        >
          <UserProfileActions
            profile={data.profile}
            isSelf={data.isSelf}
            isPartner={data.isPartner}
            isBlockedByMe={data.isBlockedByMe}
            currentRelationshipStatus={data.currentRelationshipStatus}
            actionLoading={data.actionLoading}
            showSecondaryActions={data.showSecondaryActions}
            setShowSecondaryActions={data.setShowSecondaryActions}
            moreButtonRef={data.moreButtonRef}
            handleAction={data.handleAction}
            navigate={data.navigate}
            trackAction={data.trackAction}
            requireVerified={data.requireVerified}
            setShowReportModal={data.setShowReportModal}
            t={data.t}
          />
        </UserProfileCard>

        {data.canViewFullProfile && (
          <UserProfileInfo
            profile={data.profile}
            userNotesCount={data.userNotesCount}
            showStudyActivity={data.showStudyActivity}
            t={data.t}
          />
        )}
      </div>

      {data.showReportModal && (
        <ReportUserModal
          reportReason={data.reportReason}
          setReportReason={data.setReportReason}
          reportDetails={data.reportDetails}
          setReportDetails={data.setReportDetails}
          setShowReportModal={data.setShowReportModal}
          t={data.t}
        />
      )}
    </div>
  );
};

export default UserProfile;
