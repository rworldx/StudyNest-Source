import React from 'react';
import Icon from '../../../ui/Icon';
import BackButton from '../../../common/BackButton';
import { ProfileUser } from '../types';

interface UserProfileCardProps {
  profile: ProfileUser;
  isSelf: boolean;
  isPrivateAccount: boolean;
  isPartner: boolean;
  canViewFullProfile: boolean;
  showOnlineStatus: boolean;
  showEmail: boolean;
  showPhone: boolean;
  t: (key: string) => string;
  children?: React.ReactNode; // Action buttons slot
}

const UserProfileCard: React.FC<UserProfileCardProps> = ({
  profile,
  isSelf,
  isPrivateAccount,
  isPartner,
  canViewFullProfile,
  showOnlineStatus,
  showEmail,
  showPhone,
  t,
  children,
}) => (
  <div className="glass-element glass-themed p-6 rounded-2xl mb-6">
    <BackButton className="mb-4 text-brown-700 dark:text-brown-300 hover:underline" label={t('common.back')} />

    {/* Profile Header */}
    <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
      <div className="w-20 h-20 bg-gradient-to-br from-brown-400 to-brown-600 rounded-full flex items-center justify-center text-white font-semibold text-3xl overflow-hidden flex-shrink-0">
        {profile.avatar || profile.profileImage ? (
          <img
            src={profile.avatar || profile.profileImage || "/default-avatar.png"}
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
            alt={profile.nickname || profile.username}
            className="w-full h-full object-cover"
          />
        ) : (
          profile.nickname?.[0]?.toUpperCase()
        )}
      </div>

      <div className="flex-1">
        <h1 className="text-2xl font-bold text-brown-900 dark:text-white">{profile.nickname}</h1>
        <p className="text-brown-600 dark:text-brown-400">@{profile.username}</p>

        <div className="flex flex-wrap gap-3 mt-2 text-sm text-brown-700 dark:text-brown-300">
          <span className="inline-flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${(showOnlineStatus && profile.isOnline) ? 'bg-green-500' : 'bg-brown-400'}`}></span>
            {(showOnlineStatus && profile.isOnline) ? t('common.online') : t('common.offline')}
          </span>

          <span className={`inline-flex items-center gap-1 ${isPrivateAccount ? 'text-brown-600 dark:text-brown-400' : 'text-blue-600 dark:text-blue-400'}`}>
            <Icon name={isPrivateAccount ? 'lock' : 'users'} className="h-4 w-4" />
            {isPrivateAccount ? t('common.private') : t('common.public')}
          </span>

          {!isSelf && isPartner && (
            <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400">
              <Icon name="user-check" className="h-4 w-4" /> {t('common.partner')}
            </span>
          )}
        </div>
      </div>
    </div>

    {/* Email and Phone */}
    {(showEmail || showPhone) && (
      <div className="mt-4 space-y-2">
        {showEmail && profile.email && (
          <div className="flex items-center gap-2 text-brown-700 dark:text-brown-300">
            <Icon name="envelope" className="h-4 w-4 text-brown-500 dark:text-brown-400" />
            <span className="text-sm">{profile.email}</span>
          </div>
        )}
        {showPhone && profile.phoneNumber && (
          <div className="flex items-center gap-2 text-brown-700 dark:text-brown-300">
            <Icon name="phone" className="h-4 w-4 text-brown-500 dark:text-brown-400" />
            <span className="text-sm">{profile.phoneNumber}</span>
          </div>
        )}
      </div>
    )}

    {/* Bio */}
    {profile.bio && (
      <div className="mt-4">
        <p className="text-brown-700 dark:text-brown-300">{profile.bio}</p>
      </div>
    )}

    {/* Action buttons injected via children */}
    {children}

    {/* Private Account Notice */}
    {isPrivateAccount && !canViewFullProfile && (
      <div className="mt-4 pt-4 border-t border-brown-200 dark:border-brown-700">
        <div className="bg-brown-100 dark:bg-brown-800 p-6 rounded-lg text-center">
          <div className="flex flex-col items-center gap-4">
            <div className="p-4 bg-brown-200 dark:bg-brown-700 rounded-full">
              <Icon name="lock" className="h-8 w-8 text-brown-600 dark:text-brown-400" />
            </div>
            <div>
              <p className="text-xl font-bold text-brown-900 dark:text-brown-100 mb-2">{t('profile.privateAccount')}</p>
              <p className="text-brown-600 dark:text-brown-400">{t('profile.privateAccountDesc')}</p>
            </div>
          </div>
        </div>
      </div>
    )}
  </div>
);

export default UserProfileCard;
