import React, { useState } from 'react';
import Icon from '../../ui/Icon';
// import PrivateAccountsSettingsLogic from './PrivacySecurityTabLogic'; 
import { User, BlockedUser } from '../../../types';
import PhoneSettings from '../PhoneSettings';
import DOBSettings from '../DOBSettings';
import { TwoFactorSettings } from '../TwoFactorSettings';
import { socketService } from '../../../services/socketService';

interface PrivacySecurityTabProps {
  user: User | null;
  updateProfile: (profileData: Partial<User>) => Promise<unknown>;
  updateUser: (user: User) => void;
  blockedUsers: BlockedUser[];
  t: (key: string) => string;
  // Handlers for modals (passed from Shell)
  onShowVerifyEmail: () => void;
  onShowChangeEmail: () => void;
  onShowChangePassword: () => void;
  onShowLoginActivity: () => void;
  onShowBlockedUsers: () => void;
  onDeleteAccount: () => void;
}

const PrivacySecurityTab: React.FC<PrivacySecurityTabProps> = ({
  user,
  updateProfile,
  updateUser,
  blockedUsers,
  t,
  onShowVerifyEmail,
  onShowChangeEmail,
  onShowChangePassword,
  onShowLoginActivity,
  onShowBlockedUsers,
  onDeleteAccount
}) => {
  const [updatingPrivate, setUpdatingPrivate] = useState(false);
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [updatingPhone, setUpdatingPhone] = useState(false);
  const [updatingActive, setUpdatingActive] = useState(false);
  const [updatingStudyActivity, setUpdatingStudyActivity] = useState(false);

  // Helper function to update privacy preferences
  const updatePrivacyPreference = async (key: string, value: boolean | string, setLoading: (v: boolean) => void) => {
    const previousPrefs = user?.preferences || null;
    const defaultPrefs: NonNullable<User['preferences']> = {
      theme: 'light',
      language: 'en',
      notifications: { email: true, push: true, partnerRequests: true, sessionReminders: true, messages: true },
      privacy: { showEmail: false, showPhone: false, profileVisibility: 'public', allowPartnerRequests: true }
    };

    const currentPrefs = user?.preferences || defaultPrefs;
    const newPrefs: NonNullable<User['preferences']> = {
      ...currentPrefs,
      privacy: {
        ...currentPrefs.privacy,
        [key]: value
      }
    } as NonNullable<User['preferences']>;

    // Optimistic update
    if (user) {
      updateUser({ ...user, preferences: newPrefs });
    }

    try {
      await updateProfile({ preferences: newPrefs });
    } catch {
      console.error(`❌ Failed to update ${key}`);
      // Revert on error
      if (user && previousPrefs) {
        updateUser({ ...user, preferences: previousPrefs });
      }
    } finally {
      setLoading(false);
    }
  };

  const getPrivacyPref = (key: string, defaultValue: boolean = false): boolean => {
    const privacy = user?.preferences?.privacy as Record<string, unknown> | undefined;
    const val = privacy?.[key];
    return typeof val === 'boolean' ? val : defaultValue;
  };

  const Section = ({ title, emoji, children }: { title: string; emoji: string; children: React.ReactNode }) => (
    <div className="glass-element p-5">
      <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
        <span>{emoji}</span>{title}
      </h5>
      {children}
    </div>
  );

  const Row = ({ label, desc, onClick, icon }: { label: string; desc?: string; onClick: () => void; icon?: string }) => (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between py-3 border-b border-brown-100 dark:border-brown-700 last:border-0 text-left group"
    >
      <div className="flex items-center gap-3">
        {icon && <span className="text-lg">{icon}</span>}
        <div>
          <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{label}</p>
          {desc && <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{desc}</p>}
        </div>
      </div>
      <Icon name="chevron-right" className="h-4 w-4 text-brown-400 group-hover:text-brown-600 dark:group-hover:text-brown-300 transition-colors flex-shrink-0" />
    </button>
  );

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Account Privacy */}
      <Section title={t('settings.accountPrivacy') || 'Account Privacy'} emoji="🛡️">
        <div className="space-y-3 mb-4">
          <div
            onClick={async () => {
              if (!user || updatingPrivate || user?.isPrivate === false) return;
              const previousIsPrivate = user.isPrivate ?? false;
              setUpdatingPrivate(true);
              if (user) updateUser({ ...user, isPrivate: false });
              try {
                await updateProfile({ isPrivate: false });
              } catch {
                if (user) updateUser({ ...user, isPrivate: previousIsPrivate });
              } finally {
                setUpdatingPrivate(false);
              }
            }}
            className={`p-4 rounded-xl cursor-pointer border-2 transition-all flex items-start gap-4 ${user?.isPrivate === false ? 'border-brown-500 bg-white dark:bg-brown-800/50 shadow-sm' : 'border-brown-100 dark:border-brown-800/50 hover:border-brown-300 dark:hover:border-brown-700 hover:bg-white/50 dark:hover:bg-brown-800/30'}`}
          >
            <div className={`p-2 rounded-full mt-0.5 transition-colors ${user?.isPrivate === false ? 'bg-gradient-brown text-white shadow-sm' : 'bg-brown-100 dark:bg-brown-800 text-brown-500 dark:text-brown-400'}`}>
              <Icon name="globe" className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-brown-900 dark:text-brown-100">{t('settings.publicAccount') || 'Public Account'}</span>
                {user?.isPrivate === false && <div className="h-2 w-2 rounded-full bg-brown-500" />}
              </div>
              <p className="text-sm text-brown-600 dark:text-brown-400">{t('settings.publicAccountDesc')}</p>
            </div>
          </div>

          <div
            onClick={async () => {
              if (!user || updatingPrivate || user?.isPrivate === true) return;
              const previousIsPrivate = user.isPrivate ?? false;
              setUpdatingPrivate(true);
               if (user) updateUser({ ...user, isPrivate: true });
              try {
                await updateProfile({ isPrivate: true });
              } catch {
                if (user) updateUser({ ...user, isPrivate: previousIsPrivate });
              } finally {
                setUpdatingPrivate(false);
              }
            }}
            className={`p-4 rounded-xl cursor-pointer border-2 transition-all flex items-start gap-4 ${user?.isPrivate === true ? 'border-brown-500 bg-white dark:bg-brown-800/50 shadow-sm' : 'border-brown-100 dark:border-brown-800/50 hover:border-brown-300 dark:hover:border-brown-700 hover:bg-white/50 dark:hover:bg-brown-800/30'}`}
          >
            <div className={`p-2 rounded-full mt-0.5 transition-colors ${user?.isPrivate === true ? 'bg-gradient-brown text-white shadow-sm' : 'bg-brown-100 dark:bg-brown-800 text-brown-500 dark:text-brown-400'}`}>
              <Icon name="lock" className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-brown-900 dark:text-brown-100">{t('settings.privateAccount') || 'Private Account'}</span>
                {user?.isPrivate === true && <div className="h-2 w-2 rounded-full bg-brown-500" />}
              </div>
              <p className="text-sm text-brown-600 dark:text-brown-400">{t('settings.privateAccountDesc')}</p>
            </div>
          </div>
        </div>
      </Section>

      {/* Visibility */}
      <Section title={t('settings.contactVisibility') || 'Contact Information'} emoji="📋">
        <div className="space-y-1">
          <div className="flex items-center justify-between py-3 border-b border-brown-100 dark:border-brown-700">
            <div className="flex-1">
              <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{t('settings.showEmailInProfile')}</p>
              <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{t('settings.showEmailInProfileDesc')}</p>
            </div>
            <button
              onClick={() => updatePrivacyPreference('showEmail', !getPrivacyPref('showEmail'), setUpdatingEmail)}
              disabled={updatingEmail}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${getPrivacyPref('showEmail') ? 'bg-brown-600' : 'bg-brown-300 dark:bg-brown-600'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${getPrivacyPref('showEmail') ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
          <div className="flex items-center justify-between py-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{t('settings.showPhoneInProfile')}</p>
              <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{t('settings.showPhoneInProfileDesc')}</p>
            </div>
            <button
              onClick={() => updatePrivacyPreference('showPhone', !getPrivacyPref('showPhone'), setUpdatingPhone)}
              disabled={updatingPhone}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${getPrivacyPref('showPhone') ? 'bg-brown-600' : 'bg-brown-300 dark:bg-brown-600'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${getPrivacyPref('showPhone') ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>
      </Section>

      {/* Activity */}
      <Section title={t('settings.activityAndStatus') || 'Activity & Status'} emoji="⏱️">
        <div className="space-y-1">
          <div className="flex items-center justify-between py-3 border-b border-brown-100 dark:border-brown-700">
            <div className="flex-1">
              <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{t('settings.showActiveStatus')}</p>
              <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{t('settings.showActiveStatusDesc')}</p>
            </div>
            <button
              onClick={async () => {
                const newValue = !getPrivacyPref('showOnlineStatus', true);
                await updatePrivacyPreference('showOnlineStatus', newValue, setUpdatingActive);
                socketService.emit('update_active_status', { showOnlineStatus: newValue });
              }}
              disabled={updatingActive}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${getPrivacyPref('showOnlineStatus', true) ? 'bg-green-500' : 'bg-brown-300 dark:bg-brown-600'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${getPrivacyPref('showOnlineStatus', true) ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
          <div className="flex items-center justify-between py-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{t('settings.showStudyActivity')}</p>
              <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{t('settings.showStudyActivityDesc')}</p>
            </div>
            <button
              onClick={() => updatePrivacyPreference('showStudyActivity', !getPrivacyPref('showStudyActivity', true), setUpdatingStudyActivity)}
              disabled={updatingStudyActivity}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${getPrivacyPref('showStudyActivity', true) ? 'bg-brown-600' : 'bg-brown-300 dark:bg-brown-600'}`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${getPrivacyPref('showStudyActivity', true) ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>
      </Section>

      {/* Account Details */}
      <Section title={t('settings.contactInfoTitle') || "Contact Info"} emoji="📧">
        {!user?.isEmailVerified && (
          <Row label={t('settings.verifyEmail')} desc={t('settings.verifyEmailDesc')} onClick={onShowVerifyEmail} icon="⚠️" />
        )}
        <Row label={t('settings.changeEmail')} desc={user?.email} onClick={onShowChangeEmail} />
        <PhoneSettings />
        <DOBSettings />
      </Section>

      {/* Security */}
      <Section title={t('settings.securityTitle') || "Security"} emoji="🔐">
        <Row label={t('settings.changePassword')} desc={t('settings.updatePasswordDesc')} onClick={onShowChangePassword} />
        <TwoFactorSettings />
        <Row 
          label={t('settings.loginActivity')} 
          desc={user?.lastLogin ? `${t('settings.lastLogin')}: ${new Date(user.lastLogin).toLocaleString()}` : t('settings.loginActivityDesc')} 
          onClick={onShowLoginActivity} 
        />
        <Row label={`${t('settings.blockedUsers')} (${blockedUsers.length})`} desc={t('settings.blockedUsersDesc')} onClick={onShowBlockedUsers} />
      </Section>

      {/* Danger Zone */}
      <div className="glass-element p-5 border-red-100 dark:border-red-900/30">
        <h5 className="text-sm font-semibold text-red-500 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span>⚠️</span>{t('settings.dangerZoneTitle') || "Danger Zone"}
        </h5>
        <button
          onClick={onDeleteAccount}
          className="w-full flex items-center justify-between py-3 text-left group"
        >
          <div>
            <p className="text-sm font-medium text-red-600 dark:text-red-400">{t('settings.deleteAccount')}</p>
            <p className="text-xs text-red-400 dark:text-red-500 mt-0.5">{t('settings.deleteAccountDesc')}</p>
          </div>
          <Icon name="chevron-right" className="h-4 w-4 text-red-400 group-hover:text-red-600 transition-colors" />
        </button>
      </div>
    </div>
  );
};

export default PrivacySecurityTab;
