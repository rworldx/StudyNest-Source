import React from 'react';
import { useProfileData } from './hooks/useProfileData';
import { useProfileEdit } from './hooks/useProfileEdit';
import { ProfileProps } from './types';
import { User as AppUser } from '../../../types';
import ProfileHeader from './components/ProfileHeader';
import ProfileCard from './components/ProfileCard';
import ProfileTabs from './components/ProfileTabs';
import ProfileSection from './components/ProfileSection';
import PartnersList from './components/PartnersList';
import PartnerRequests from './components/PartnerRequests';
import ProfileEditForm from './components/ProfileEditForm';

const Profile: React.FC<ProfileProps> = ({ viewingUserId, onBack }) => {
  const data = useProfileData(viewingUserId);
  const edit = useProfileEdit({
    user: data.user as AppUser | null,
    updateUser: data.updateUser,
    currentUser: data.currentUser,
    t: data.t,
  });

  const renderSection = () => {
    if (edit.isEditing) {
      return (
        <ProfileEditForm
          editForm={edit.editForm}
          setEditForm={edit.setEditForm}
          currentUser={data.currentUser}
          photoPreview={edit.photoPreview}
          buildAvatar={data.buildAvatar}
          handlePhotoUpload={edit.handlePhotoUpload}
          handleUsernameChange={edit.handleUsernameChange}
          usernameStatus={edit.usernameStatus}
          usernameError={edit.usernameError}
          orderedCountryNames={data.orderedCountryNames}
          handleAddTimeSlot={edit.handleAddTimeSlot}
          handleRemoveTimeSlot={edit.handleRemoveTimeSlot}
          handleTimeSlotChange={edit.handleTimeSlotChange}
          formError={edit.formError}
          t={data.t}
        />
      );
    }

    switch (data.activeTab) {
      case 'profile':
        return (
          <ProfileSection
            currentUser={data.currentUser}
            isOwnProfile={data.isOwnProfile}
            t={data.t}
            minutesSatToFri={data.minutesSatToFri}
            partners={data.partners}
            partnerCount={data.partnerCount}
          />
        );
      case 'partners':
        return (
          <PartnersList
            partners={data.partners}
            isPartnersLoading={data.isPartnersLoading}
            t={data.t}
            navigate={data.navigate}
          />
        );
      case 'partner-requests':
        return (
          <PartnerRequests
            partnerRequests={data.partnerRequests}
            isRequestsLoading={data.isRequestsLoading}
            actingRequestId={data.actingRequestId}
            handleAcceptRequest={data.handleAcceptRequest}
            handleRejectRequest={data.handleRejectRequest}
            t={data.t}
          />
        );
      default:
        return (
          <ProfileSection
            currentUser={data.currentUser}
            isOwnProfile={data.isOwnProfile}
            t={data.t}
            minutesSatToFri={data.minutesSatToFri}
            partners={data.partners}
            partnerCount={data.partnerCount}
          />
        );
    }
  };

  return (
    <div className={`space-y-6  pb-[calc(1.5rem+env(safe-area-inset-bottom))]`} style={{ paddingBottom: 'calc(var(--sn-bottom-nav-h, 96px) + env(safe-area-inset-bottom) + 1.5rem)' }}>
      {/* Header */}
      <ProfileHeader
        onBack={onBack}
        isOwnProfile={data.isOwnProfile}
        isEditing={edit.isEditing}
        currentUser={data.currentUser}
        startEdit={edit.startEdit}
        handleCancelEdit={edit.handleCancelEdit}
        handleSaveProfile={edit.handleSaveProfile}
        t={data.t}
      />

      {/* Profile Header Card */}
      <ProfileCard
        currentUser={data.currentUser}
        isOwnProfile={data.isOwnProfile}
        isSocketConnected={data.isSocketConnected}
        photoPreview={edit.photoPreview}
        buildAvatar={data.buildAvatar}
        viewingUserId={viewingUserId}
        sendStatus={data.sendStatus}
        setSendStatus={data.setSendStatus}
        navigate={data.navigate}
        t={data.t}
      />

      {/* Private profile gating */}
      {data.isPrivateView ? (
        <div className="glass-element p-6">
          <p className="text-brown-700 dark:text-brown-300">This profile is private.</p>
        </div>
      ) : !edit.isEditing && (
        <ProfileTabs
          activeTab={data.activeTab}
          setActiveTab={data.setActiveTab}
          isOwnProfile={data.isOwnProfile}
          partnerRequests={data.partnerRequests}
          partnerCount={data.partnerCount}
          t={data.t}
        />
      )}

      {/* Content */}
      {!data.isPrivateView && (
        <div key={data.activeTab} className="animate-[slideInFromRight_0.4s_cubic-bezier(0.4,0,0.2,1)]">
          {renderSection()}
        </div>
      )}
      {edit.saveSuccess && (
        <div className="fixed bottom-4 right-4 bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg z-50">
          {edit.saveSuccess}
        </div>
      )}
    </div>
  );
};

export default Profile;
