import React from 'react';
import { ChevronLeft } from 'lucide-react';
import Icon from '../../../ui/Icon';
import { User as AppUser } from '../../../../types';

interface ProfileHeaderProps {
  onBack?: () => void;
  isOwnProfile: boolean;
  isEditing: boolean;
  currentUser: AppUser;
  startEdit: () => void;
  handleCancelEdit: () => void;
  handleSaveProfile: () => void;
  t: (key: string) => string;
}

const ProfileHeader: React.FC<ProfileHeaderProps> = ({ onBack, isOwnProfile, isEditing, currentUser, startEdit, handleCancelEdit, handleSaveProfile, t }) => (
  <div className={`flex items-center justify-between `}>
    <div className={`flex items-center space-x-4 `}>
      {onBack && (
        <button
          onClick={onBack}
          className="p-2 text-brown-600 dark:text-brown-400 hover:text-brown-900 dark:hover:text-brown-200 transition-colors"
        >
          <ChevronLeft className={`h-6 w-6 `} />
        </button>
      )}
      <h1 className="text-2xl sm:text-3xl font-bold text-brown-900 dark:text-brown-100">
        {isOwnProfile ? t('nav.profile') : `${currentUser?.nickname}'s ${t('nav.profile')}`}
      </h1>
    </div>

    {isOwnProfile && !isEditing && (
      <button
        onClick={startEdit}
        className="group relative overflow-hidden rounded-xl bg-gradient-to-r from-brown-600 to-brown-500 text-white px-4 py-2 shadow-md hover:shadow-lg transition-all duration-300 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-brown-400"
      >
        <span className="hover-bg"></span>
        <span className="inline-flex items-center gap-2">
          <Icon name="pencil" className="h-4 w-4" />
          <span>{t('profile.editProfile')}</span>
        </span>
      </button>
    )}
    {isOwnProfile && isEditing && (
      <div className={`flex items-center gap-2 `}>
        <button
          onClick={handleCancelEdit}
          className="group relative overflow-hidden glass-button px-3 py-2 rounded-lg font-medium hover:shadow-sm active:scale-[0.98] transition-all"
        >
          <span className="hover-bg" />
          <span className="inline-flex items-center gap-2">
            <Icon name="x" className="h-4 w-4" />
            {t('common.cancel')}
          </span>
        </button>
        <button
          onClick={handleSaveProfile}
          className="relative overflow-hidden rounded-lg bg-gradient-to-r from-brown-600 to-brown-500 text-white px-3 py-2 font-semibold shadow-md hover:shadow-lg transition-all duration-300 active:scale-[0.98]"
        >
          <span className="hover-bg" />
          <span className="inline-flex items-center gap-2">
            <Icon name="check" className="h-4 w-4" />
            {t('profile.saveChanges')}
          </span>
        </button>
      </div>
    )}
  </div>
);

export default ProfileHeader;
