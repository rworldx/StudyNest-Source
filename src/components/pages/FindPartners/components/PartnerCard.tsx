import React from 'react';
import Icon from '../../../ui/Icon';
import { countryNames } from '../../../../data/countryNames';
import type { UserCardProps } from '../types';

const UserCardBase: React.FC<UserCardProps> = ({ user, onViewProfile, t }) => {
  const handleCardClick = () => {
    if (onViewProfile) {
      onViewProfile(user.id, user.username);
    }
  };

  return (
    <div className="glass-content-card cursor-pointer group relative" onClick={handleCardClick}>
      {/* Match Percentage Badge (top-right) */}
      {typeof user.matchPercentage === 'number' ? (
        <div className="absolute -top-2 -right-2 z-10 flex-shrink-0">
          <div
            className={
              `px-2 py-1 text-xs font-semibold rounded-full shadow-sm ` +
              ((user.matchPercentage >= 85)
                ? 'bg-green-500 text-white'
                : (user.matchPercentage >= 70)
                  ? 'bg-blue-500 text-white'
                  : (user.matchPercentage >= 60)
                    ? 'bg-yellow-500 text-white'
                    : 'bg-gray-400 text-white')
            }
          >
            {user.matchPercentage}%
          </div>
        </div>
      ) : null}
      {/* User Info */}
      <div className="flex items-start justify-between mb-4 min-w-0">
        <div className="flex items-center min-w-0 flex-1">
          <div className="w-12 h-12 bg-gradient-to-br from-brown-400 to-brown-600 rounded-full flex items-center justify-center text-white font-semibold text-lg overflow-hidden flex-shrink-0">
            {(user.profileImage || user.avatar) ? (
              <img
                loading="lazy"
                src={user.profileImage || user.avatar || "/default-avatar.png"}
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                alt={user.nickname || user.username}
                className="w-full h-full object-cover"
              />
            ) : (
              (user.nickname?.[0] || user.username?.[0] || 'U').toUpperCase()
            )}
          </div>
          <div className="ml-3 min-w-0 flex-1">
            <h3 className="font-semibold text-brown-900 dark:text-white truncate block">{user.nickname}</h3>
            <p className="text-sm text-brown-600 dark:text-brown-400 truncate block">@{user.username}</p>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className={`inline-flex items-center gap-1 flex-shrink-0 ${user.isOnline ? 'text-green-600 dark:text-green-400' : 'text-brown-500 dark:text-brown-400'}`}>
                <span className={`w-2 h-2 rounded-full ${user.isOnline ? 'bg-green-500' : 'bg-brown-400'}`}></span>
                {user.isOnline ? t('common.online') : t('common.offline')}
              </span>
              <span className="text-brown-400 dark:text-brown-500 flex-shrink-0">•</span>
              <span className={`inline-flex items-center gap-1 flex-shrink-0 ${user.isPrivate ? 'text-brown-600 dark:text-brown-400' : 'text-blue-600 dark:text-blue-400'}`}>
                <Icon name={user.isPrivate ? 'lock' : 'users'} className="h-3 w-3" />
                {user.isPrivate ? t('common.private') : t('common.public')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bio */}
      {user.bio && (
        <p className="text-sm text-brown-600 dark:text-brown-400 mb-4 line-clamp-2">
          {user.bio}
        </p>
      )}

      {/* Study Info */}
      {(() => {
        const university = user.university || user.institution;
        const level = user.level;
        const style = user.studyStyle;
        const country = (typeof user.location === 'object' && user.location)
          ? user.location.country
          : user.country;
        const hasAny = Boolean(university || level || style || country);
        if (!hasAny) return null;
        return (
          <div className="space-y-3 mb-4">
            {university && (
              <div className="text-sm">
                <div className="text-brown-600 dark:text-brown-400">{t('profile.universitySchool')}:</div>
                <div className="text-brown-900 dark:text-white mt-0.5">{university}</div>
              </div>
            )}
            {level && (
              <div className="text-sm">
                <div className="text-brown-600 dark:text-brown-400">{t('common.level')}:</div>
                <div className="text-brown-900 dark:text-white capitalize mt-0.5">{level}</div>
              </div>
            )}
            {style && (
              <div className="text-sm">
                <div className="text-brown-600 dark:text-brown-400">{t('common.studyStyle')}:</div>
                <div className="text-brown-900 dark:text-white capitalize mt-0.5">{style}</div>
              </div>
            )}
            {country && (
              <div className="text-sm">
                <div className="text-brown-600 dark:text-brown-400">{t('profile.country')}:</div>
                <div className="text-brown-900 dark:text-white mt-0.5">
                  {(countryNames.find((c) => c.name.toLowerCase() === String(country).toLowerCase()) || { flag: '', name: country as string }).flag}
                  {' '}
                  {(countryNames.find((c) => c.name.toLowerCase() === String(country).toLowerCase()) || { flag: '', name: country as string }).name}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Click to view indicator */}
      <div className="flex items-center justify-between pt-4 mt-4 border-t border-brown-200 dark:border-brown-700">
        <div className="flex items-center gap-2 text-brown-600 dark:text-brown-400 text-sm font-medium group-hover:text-brown-900 dark:group-hover:text-brown-100 transition-colors">
          <Icon name="user" className="h-4 w-4" />
          <span>{t('partners.clickToViewProfile') || 'Click to view profile'}</span>
        </div>
        <Icon name="chevron-right" className="h-5 w-5 text-brown-500 dark:text-brown-400 group-hover:translate-x-1 group-hover:text-brown-700 dark:group-hover:text-brown-200 transition-all" />
      </div>
    </div>
  );
};

const PartnerCard = React.memo(UserCardBase);

export default PartnerCard;
