import React, { useState, useEffect, useRef } from 'react';
import { useTheme } from '../contexts/ThemeContext.context';
import { useAuth } from '../contexts/AuthContext.context';
import { useLanguage } from '../contexts/LanguageContext';
import Icon, { IconName } from './ui/Icon';
import { BlockedUser } from '../types';
import { apiService } from '../services/api';

// Import Tab components
import AppearanceTab from './settings/tabs/AppearanceTab';
import NotificationsTab from './settings/tabs/NotificationsTab';
import LanguageRegionTab from './settings/tabs/LanguageRegionTab';
import PrivacySecurityTab from './settings/tabs/PrivacySecurityTab';
import HelpSupportTab from './settings/tabs/HelpSupportTab';

// Import Modals/Sub-components
import LoginActivityModal from './settings/LoginActivityModal';
import VerifyEmailModal from './settings/VerifyEmailModal';
import ChangeEmailModal from './settings/ChangeEmailModal';
import ChangePasswordModal from './settings/ChangePasswordModal';
import BlockedUsersModal from './settings/BlockedUsersModal';
import DeleteAccountModal from './settings/DeleteAccountModal';
import HelpModal from './settings/HelpModal';
import FeedbackModals from './settings/FeedbackModals';

interface SettingsProps {
  forcedTab?: string;
}

const getLocalBool = (key: string, fallback: boolean) => {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage?.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const Settings: React.FC<SettingsProps> = ({ forcedTab }) => {
  const { theme, setTheme, currentTheme } = useTheme();
  const { user, updateProfile, updateUser, refreshUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [activeSection, setActiveSection] = useState('appearance');
  
  // Modal states
  const [showVerifyEmailModal, setShowVerifyEmailModal] = useState(false);
  const [showChangeEmailModal, setShowChangeEmailModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showLoginActivityModal, setShowLoginActivityModal] = useState(false);
  const [showBlockedUsers, setShowBlockedUsers] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [showPasswordChangeSuccess, setShowPasswordChangeSuccess] = useState(false);
  const [showOTPSuccess, setShowOTPSuccess] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [helpModalContent, setHelpModalContent] = useState({ title: '', subtitle: '', description: '' });
  const [showError, setShowError] = useState('');
  
  // Form states
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [passwords, setPasswords] = useState({
    current: '',
    new: '',
    confirm: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  
  // Independent verification states
  const [verifyEmailState, setVerifyEmailState] = useState({ showOTP: false, otp: '' });
  const [changeEmailState, setChangeEmailState] = useState({ showOTP: false, otp: '' });

  const [notifications, setNotifications] = useState({
    // Backend keys (persisted)
    inApp: true,
    email: false,
    push: false,
    partnerRequests: true,
    messages: true,
    sessionInvites: true,
    sessionReminders: true,
    notesInteractions: true,
    activityAlerts: true,
    aiAlerts: true,
    systemAlerts: true,
    // Local-only keys (not in backend schema)
    soundEnabled: getLocalBool('studynest_notifications_sound', true),
    browserEnabled: typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted' && getLocalBool('studynest_notifications_browser', true)
  });

  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);

  // Load notification settings from backend on mount
  useEffect(() => {
    apiService.getNotificationSettings().then(settings => {
      setNotifications(prev => ({
        ...prev,
        inApp: settings.inApp ?? prev.inApp,
        email: settings.email ?? prev.email,
        push: settings.push ?? prev.push,
        partnerRequests: settings.partnerRequests ?? prev.partnerRequests,
        messages: settings.messages ?? prev.messages,
        sessionInvites: settings.sessionInvites ?? prev.sessionInvites,
        sessionReminders: settings.sessionReminders ?? prev.sessionReminders,
        notesInteractions: settings.notesInteractions ?? prev.notesInteractions,
        activityAlerts: settings.activityAlerts ?? prev.activityAlerts,
        aiAlerts: settings.aiAlerts ?? prev.aiAlerts,
        systemAlerts: settings.systemAlerts ?? prev.systemAlerts,
        soundEnabled: getLocalBool('studynest_notifications_sound', true),
        browserEnabled: typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted' && getLocalBool('studynest_notifications_browser', true)
      }));
    }).catch(() => { });

    apiService.getBlockedUsers().then(users => {
      const normalized = (users || []).map((u: { id?: string; _id?: string; username: string; nickname?: string; profileImage?: string; avatar?: string; blockedAt?: string }) => ({
        id: u.id || u._id || '',
        username: u.username,
        name: u.nickname || u.username || 'User',
        avatar: u.avatar || u.profileImage || '',
        blockedAt: u.blockedAt ? new Date(u.blockedAt) : new Date()
      })) as BlockedUser[];
      setBlockedUsers(normalized);
    }).catch(() => { });
  }, []);

  // Handle deep-link query parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let consumed = false;

    if (params.get('verify') === 'true' && user && !user.isEmailVerified) {
      setActiveSection('privacy-security');
      setShowVerifyEmailModal(true);
      consumed = true;
    }

    const sectionToTab: Record<string, string> = {
      'appearance': 'appearance',
      'notifications': 'notifications',
      'language': 'language-region',
      'privacy': 'privacy-security',
      'security': 'privacy-security',
      'help': 'help-support'
    };

    const settingsTabParam = forcedTab || params.get('settingsTab');
    const sectionParam = params.get('section');

    if (settingsTabParam && ['appearance', 'notifications', 'language-region', 'privacy-security', 'help-support'].includes(settingsTabParam)) {
      setActiveSection(settingsTabParam);
      consumed = true;
    } else if (sectionParam && sectionToTab[sectionParam]) {
      setActiveSection(sectionToTab[sectionParam]);
      consumed = true;
    }

    if (params.get('modal') === 'login-activity') {
      setShowLoginActivityModal(true);
      consumed = true;
    }

    if (params.get('tab') === 'profile') {
      window.location.href = '/dashboard?tab=profile';
      return;
    }

    if (consumed) {
      params.delete('section');
      params.delete('modal');
      params.delete('verify');
      const remaining = params.toString();
      const cleanUrl = window.location.pathname + (remaining ? `?${remaining}` : '');
      window.history.replaceState({}, '', cleanUrl);
    }
  }, [user, forcedTab]);

  // Sync active section to URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('settingsTab') !== activeSection && !forcedTab) {
      params.set('settingsTab', activeSection);
      const cleanUrl = window.location.pathname + '?' + params.toString();
      window.history.replaceState({}, '', cleanUrl);
    }
  }, [activeSection, forcedTab]);

  const notifSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleNotifChange = (key: string, value: boolean) => {
    const updated = { ...notifications, [key]: value };
    setNotifications(updated as typeof notifications);

    const backendKeys = [
      'inApp', 'email', 'push', 'partnerRequests', 'messages',
      'sessionInvites', 'sessionReminders', 'notesInteractions',
      'aiAlerts', 'activityAlerts', 'systemAlerts'
    ];

    if (backendKeys.includes(key)) {
      if (notifSaveTimer.current) clearTimeout(notifSaveTimer.current);
      notifSaveTimer.current = setTimeout(() => {
        apiService.updateNotificationSettings({ [key]: value }).catch(() => { });
      }, 600);
    }

    if (typeof window !== 'undefined') {
      if (key === 'soundEnabled') {
        localStorage.setItem('studynest_notifications_sound', JSON.stringify(value));
      }

      if (key === 'browserEnabled') {
        localStorage.setItem('studynest_notifications_browser', JSON.stringify(value));
      }
    }
  };

  const handlePasswordChange = async () => {
    if (passwords.new !== passwords.confirm) {
      setShowError('New passwords do not match');
      return;
    }
    try {
      await apiService.changePassword(passwords.current, passwords.new);
      setPasswords({ current: '', new: '', confirm: '' });
      setShowChangePasswordModal(false);
      setShowPasswordChangeSuccess(true);
    } catch (error: unknown) {
      setShowError((error as Error).message || 'Failed to change password');
    }
  };

  const handleSendEmailOTP = async () => {
    try {
      await apiService.requestEmailChange(passwords.current, newEmail);
      setChangeEmailState(prev => ({ ...prev, showOTP: true }));
    } catch (error: unknown) {
      setShowError((error as Error).message || 'Failed to send verification code');
    }
  };

  const handleSendVerifyEmailOTP = async () => {
    setIsSendingEmail(true);
    try {
      await apiService.sendEmailVerification();
      setVerifyEmailState(prev => ({ ...prev, showOTP: true }));
    } catch (error: unknown) {
      setShowError((error as { friendly?: { message?: string }; message?: string }).friendly?.message || "We couldn't send the verification code. Please try again.");
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleVerifyEmailOTP = async () => {
    try {
      await apiService.confirmEmailChange(changeEmailState.otp);
      await refreshUser(true);
      setShowChangeEmailModal(false);
      setChangeEmailState({ showOTP: false, otp: '' });
      setShowOTPSuccess(true);
    } catch (error: unknown) {
      setShowError((error as { friendly?: { message?: string }; message?: string }).friendly?.message || 'Invalid code.');
    }
  };

  const handleVerifyExistingEmailOTP = async () => {
    try {
      await apiService.verifyExistingEmail(verifyEmailState.otp);
      updateUser({ isEmailVerified: true } as Partial<import('../types').User>);
      setShowVerifyEmailModal(false);
      setVerifyEmailState({ showOTP: false, otp: '' });
      updateUser({ isEmailVerified: true });
    } catch (error: unknown) {
      setShowError((error as { friendly?: { message?: string }; message?: string }).friendly?.message || 'Invalid code.');
    }
  };

  const handleConfirmDeleteAccount = async () => {
    try {
      await apiService.deleteAccount();
      localStorage.clear();
      window.location.href = '/';
    } catch (error: unknown) {
      setShowError((error as Error).message || 'Failed to delete account');
      setShowDeleteAccountModal(false);
    }
  };

  const handleUnblockUser = async (userId: string) => {
    try {
      await apiService.unblockUser(userId);
      setBlockedUsers(prev => prev.filter(u => u.id !== userId));
    } catch (error: unknown) {
      setShowError((error as Error).message || 'Failed to unblock user');
    }
  };

  const settingSections: { id: string; label: string; icon: IconName }[] = [
    { id: 'appearance', label: t('settings.appearance'), icon: 'cog' },
    { id: 'notifications', label: t('settings.notifications'), icon: 'bell' },
    { id: 'language-region', label: t('settings.languageAndRegion') || t('settings.language'), icon: 'globe' },
    { id: 'privacy-security', label: t('settings.privacy'), icon: 'shield' },
    { id: 'help-support', label: t('settings.help'), icon: 'question' }
  ];

  const renderSection = () => {
    switch (activeSection) {
      case 'appearance':
        return <AppearanceTab currentTheme={currentTheme} theme={theme} setTheme={setTheme} t={t} />;
      case 'notifications':
        return <NotificationsTab notifications={notifications} onNotifChange={handleNotifChange} t={t} />;
      case 'language-region':
        return <LanguageRegionTab user={user} language={language} setLanguage={setLanguage} updateProfile={updateProfile} t={t} />;
      case 'privacy-security':
        return (
          <PrivacySecurityTab
            user={user}
            updateProfile={updateProfile}
            updateUser={updateUser}
            blockedUsers={blockedUsers}
            t={t}
            onShowVerifyEmail={() => setShowVerifyEmailModal(true)}
            onShowChangeEmail={() => setShowChangeEmailModal(true)}
            onShowChangePassword={() => setShowChangePasswordModal(true)}
            onShowLoginActivity={() => setShowLoginActivityModal(true)}
            onShowBlockedUsers={() => setShowBlockedUsers(true)}
            onDeleteAccount={() => setShowDeleteAccountModal(true)}
          />
        );
      case 'help-support':
        return <HelpSupportTab onShowHelpModal={(content) => { setHelpModalContent(content); setShowHelpModal(true); }} t={t} />;
      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pt-6 px-4 pb-20 sm:p-6 lg:p-8" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-brown-900 dark:text-brown-100 flex items-center gap-2">
          ⚙️ {t('nav.settings')}
        </h1>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        <div className="w-full md:w-64 flex-shrink-0">
          <div className="flex flex-col gap-1 p-2 glass-element rounded-2xl md:sticky md:top-24">
            {settingSections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`flex items-center justify-start gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeSection === section.id
                  ? 'bg-brown-600 text-white shadow-sm'
                  : 'text-brown-600 dark:text-brown-400 hover:bg-brown-100 dark:hover:bg-brown-800'
                  }`}
              >
                <Icon name={section.icon} className="h-5 w-5" />
                {section.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-3 min-w-0">
          {renderSection()}
        </div>
      </div>

      <VerifyEmailModal 
        isOpen={showVerifyEmailModal} 
        onClose={() => {
          setShowVerifyEmailModal(false);
          setVerifyEmailState({ showOTP: false, otp: '' });
        }}
        isSendingEmail={isSendingEmail}
        showEmailOTP={verifyEmailState.showOTP}
        emailOTP={verifyEmailState.otp}
        setEmailOTP={(val) => setVerifyEmailState(prev => ({ ...prev, otp: val }))}
        handleSendVerifyEmailOTP={handleSendVerifyEmailOTP}
        handleVerifyExistingEmailOTP={handleVerifyExistingEmailOTP}
        setShowEmailOTP={(val) => setVerifyEmailState(prev => ({ ...prev, showOTP: val }))}
        t={t}
      />

      <ChangeEmailModal 
        isOpen={showChangeEmailModal}
        onClose={() => {
          setShowChangeEmailModal(false);
          setChangeEmailState({ showOTP: false, otp: '' });
          setPasswords(prev => ({ ...prev, current: '' }));
          setNewEmail('');
        }}
        showEmailOTP={changeEmailState.showOTP}
        passwords={passwords}
        setPasswords={setPasswords}
        newEmail={newEmail}
        setNewEmail={setNewEmail}
        emailOTP={changeEmailState.otp}
        setEmailOTP={(val) => setChangeEmailState(prev => ({ ...prev, otp: val }))}
        handleSendEmailOTP={handleSendEmailOTP}
        handleVerifyEmailOTP={handleVerifyEmailOTP}
        t={t}
      />

      <ChangePasswordModal 
        isOpen={showChangePasswordModal}
        onClose={() => {
          setShowChangePasswordModal(false);
          setPasswords({ current: '', new: '', confirm: '' });
          setShowPassword(false);
        }}
        passwords={passwords}
        setPasswords={setPasswords}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        handlePasswordChange={handlePasswordChange}
        t={t}
      />

      <BlockedUsersModal 
        isOpen={showBlockedUsers}
        onClose={() => setShowBlockedUsers(false)}
        blockedUsers={blockedUsers}
        handleUnblockUser={handleUnblockUser}
        t={t}
      />

      <DeleteAccountModal 
        isOpen={showDeleteAccountModal}
        onClose={() => setShowDeleteAccountModal(false)}
        handleConfirmDeleteAccount={handleConfirmDeleteAccount}
      />

      <HelpModal 
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        title={helpModalContent.title}
        subtitle={helpModalContent.subtitle}
        description={helpModalContent.description}
      />

      <FeedbackModals 
        showOTPSuccess={showOTPSuccess}
        setShowOTPSuccess={setShowOTPSuccess}
        showError={showError}
        setShowError={setShowError}
        showPasswordChangeSuccess={showPasswordChangeSuccess}
        setShowPasswordChangeSuccess={setShowPasswordChangeSuccess}
      />

      <LoginActivityModal isOpen={showLoginActivityModal} onClose={() => setShowLoginActivityModal(false)} />
    </div>
  );
};

export default Settings;