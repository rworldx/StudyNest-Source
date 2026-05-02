import React from 'react';
import { AdvancedImage } from '@cloudinary/react';
import { Mail } from 'lucide-react';
import { NavigateFunction } from 'react-router-dom';
import Icon from '../../../ui/Icon';
import { User as AppUser } from '../../../../types';
import apiService from '../../../../services/api';

interface ProfileCardProps {
  currentUser: AppUser;
  isOwnProfile: boolean;
  isSocketConnected: boolean;
  photoPreview: string | null;
  buildAvatar: (publicId?: string | null) => ReturnType<import('@cloudinary/url-gen').Cloudinary['image']> | null;
  viewingUserId?: string;
  sendStatus: 'idle' | 'pending' | 'sent' | 'error';
  setSendStatus: React.Dispatch<React.SetStateAction<'idle' | 'pending' | 'sent' | 'error'>>;
  navigate: NavigateFunction;
  t: (key: string) => string;
}

const ProfileCard: React.FC<ProfileCardProps> = ({
  currentUser, isOwnProfile, isSocketConnected, photoPreview, buildAvatar,
  viewingUserId, sendStatus, setSendStatus, navigate, t,
}) => (
  <div className="bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:to-silver-900 rounded-xl p-6 border border-brown-200 dark:border-brown-700">
    <div className={`flex flex-col sm:flex-row items-center space-y-4 sm:space-y-0 sm:space-x-6 `}>
      <div className="relative">
        <div className="w-24 h-24 bg-gradient-brown rounded-full flex items-center justify-center text-white text-3xl font-bold overflow-hidden">
          {(photoPreview || currentUser?.avatar || currentUser?.profileImage) ? (
            <img src={(photoPreview as string) || (currentUser?.avatar as string) || (currentUser?.profileImage as string)} alt="Profile" className="w-full h-full object-cover" />
          ) : (currentUser?.profileImagePublicId && import.meta.env.VITE_CLOUDINARY_CLOUD_NAME) ? (
            <AdvancedImage cldImg={buildAvatar(currentUser.profileImagePublicId) as NonNullable<ReturnType<typeof buildAvatar>>} className="w-full h-full object-cover" />
          ) : (
            currentUser?.nickname?.charAt(0) || currentUser?.name?.charAt(0) || '?'
          )}
        </div>
        {currentUser?.preferences?.privacy?.showOnlineStatus !== false && (isOwnProfile ? isSocketConnected : currentUser?.isOnline) && (
          <span className="absolute bottom-0 right-0 translate-x-1/4 translate-y-1/4 w-5 h-5 rounded-full bg-green-500 ring-2 ring-[var(--bg-primary,white)] dark:ring-brown-800" />
        )}
      </div>

      <div className="flex-1 text-center sm:text-left">
        <h2 className="text-2xl font-bold text-brown-900 dark:text-brown-100">{currentUser?.nickname}</h2>
        <p className="text-brown-600 dark:text-brown-400">@{currentUser?.username}</p>
        {currentUser?.university && currentUser?.major && (
          <p className="text-brown-500 dark:text-brown-500 mt-1">
            {currentUser.major} | {currentUser.university}
          </p>
        )}
        <div className={`flex flex-col items-center sm:items-start gap-2 mt-3`}>
          {currentUser?.email && (
            <div className={`flex items-center  space-x-2`}>
              <Mail className="h-4 w-4 text-brown-500 dark:text-brown-500" />
              <span className="text-sm text-brown-600 dark:text-brown-400">{currentUser.email}</span>
            </div>
          )}
          <div className={`flex items-center  space-x-2`}>
            <span className="inline-flex items-center gap-1 text-sm text-brown-600 dark:text-brown-400">
              <span className={`w-2 h-2 rounded-full ${(currentUser?.preferences?.privacy?.showOnlineStatus !== false && (isOwnProfile ? isSocketConnected : currentUser?.isOnline)) ? 'bg-green-500' : 'bg-brown-400'}`}></span>
              {(currentUser?.preferences?.privacy?.showOnlineStatus !== false && (isOwnProfile ? isSocketConnected : currentUser?.isOnline)) ? t('common.online') : t('common.offline')}
            </span>
            <span className="text-brown-400 dark:text-brown-500">•</span>
            <span className={`inline-flex items-center gap-1 text-sm ${currentUser?.isPrivate ? 'text-brown-600 dark:text-brown-400' : 'text-blue-600 dark:text-blue-400'}`}>
              <Icon name={currentUser?.isPrivate ? 'lock' : 'users'} className="h-4 w-4" />
              {currentUser?.isPrivate ? t('common.private') : t('common.public')}
            </span>
          </div>
        </div>
      </div>

      {!isOwnProfile && (
        <div className={`flex flex-col space-y-2 items-start`}>
          <div className="flex flex-wrap gap-2">
            <button
              className="bg-gradient-brown text-white px-4 py-2 rounded-lg hover:opacity-90 transition-all flex items-center space-x-2 disabled:opacity-60"
              disabled={sendStatus === 'pending' || sendStatus === 'sent' || !viewingUserId}
              onClick={async () => {
                if (!viewingUserId) return;
                try {
                  setSendStatus('pending');
                  await apiService.sendPartnerRequest(viewingUserId);
                  setSendStatus('sent');
                } catch {
                  setSendStatus('error');
                }
              }}
            >
              <Icon name="user-plus" className="h-4 w-4" />
              <span>
                {sendStatus === 'sent' ? t('settings.acceptedRequests') : t('partners.sendPartnerRequest')}
              </span>
            </button>
            <button
              className="bg-gradient-silver text-white px-4 py-2 rounded-lg hover:opacity-90 transition-all flex items-center space-x-2"
              onClick={() => navigate('/dashboard?tab=messages')}
            >
              <Icon name="chat" className="h-4 w-4" />
              <span>{t('common.message')}</span>
            </button>
            <button
              className="px-4 py-2 rounded-lg border border-brown-300 dark:border-brown-600 hover:bg-brown-50 dark:hover:bg-brown-700 flex items-center space-x-2"
              onClick={() => alert(t('common.blocked'))}
            >
              <Icon name="no-symbol" className="h-4 w-4" />
              <span>Block</span>
            </button>
            <button
              className="px-4 py-2 rounded-lg border border-brown-300 dark:border-brown-600 hover:bg-brown-50 dark:hover:bg-brown-700 flex items-center space-x-2"
              onClick={() => alert('Reported')}
            >
              <Icon name="shield" className="h-4 w-4" />
              <span>Report</span>
            </button>
            <button
              className="px-4 py-2 rounded-lg border border-brown-300 dark:border-brown-600 hover:bg-brown-50 dark:hover:bg-brown-700 flex items-center space-x-2"
              onClick={async () => {
                const url = `https://studynest.com/u/${currentUser?.id || viewingUserId}`;
                if ('share' in navigator) {
                  try {
                    await navigator.share({ title: 'StudyNest Profile', url });
                  } catch { /* ignore */ }
                } else {
                  try {
                    const nav = navigator as unknown as Navigator;
                    if (nav.clipboard) {
                      await nav.clipboard.writeText(url);
                      alert('Profile URL copied');
                    }
                  } catch { /* ignore */ }
                }
              }}
            >
              <Icon name="share" className="h-4 w-4" />
              <span>Share</span>
            </button>
            <button
              className="px-4 py-2 rounded-lg border border-brown-300 dark:border-brown-600 hover:bg-brown-50 dark:hover:bg-brown-700 flex items-center space-x-2"
              onClick={async () => {
                const url = `https://studynest.com/u/${currentUser?.id || viewingUserId}`;
                try {
                  const nav = navigator as unknown as Navigator;
                  if (nav.clipboard) {
                    await nav.clipboard.writeText(url);
                    alert('Copied');
                  }
                } catch { /* ignore */ }
              }}
            >
              <Icon name="file-text" className="h-4 w-4" />
              <span>Copy URL</span>
            </button>
          </div>
        </div>
      )}
    </div>
  </div>
);

export default ProfileCard;
