import React from 'react';

interface NotificationsTabProps {
  notifications: Record<string, boolean>;
  onNotifChange: (key: string, value: boolean) => void;
  t: (key: string) => string;
}

const NotificationsTab: React.FC<NotificationsTabProps> = ({ notifications, onNotifChange, t }) => {
  // Helper: toggle row
  const Toggle = ({
    label, desc, keyName, disabled, locked
  }: { label: string; desc: string; keyName: string; disabled?: boolean; locked?: boolean }) => {
    const value = !!notifications[keyName];
    return (
      <div className="flex items-center justify-between py-3 border-b border-brown-100 dark:border-brown-700 last:border-0">
        <div className="flex-1 pr-4">
          <p className={`text-sm font-medium ${disabled ? 'text-brown-400 dark:text-brown-500' : 'text-brown-900 dark:text-brown-100'}`}>
            {label}
            {locked && <span className="ml-2 text-xs bg-brown-100 dark:bg-brown-700 text-brown-500 px-1.5 py-0.5 rounded">{t('settings.notif.alwaysOn') || "Always on"}</span>}
          </p>
          <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{desc}</p>
        </div>
        <button
          disabled={disabled || locked}
          onClick={() => !locked && onNotifChange(keyName, !value)}
          className={`relative flex-shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors ${value ? 'bg-brown-600' : 'bg-brown-300 dark:bg-brown-600'
            } ${disabled || locked ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${value ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>
    );
  };

  const Section = ({ title, emoji, children }: { title: string; emoji: string; children: React.ReactNode }) => (
    <div className="glass-element p-5">
      <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
        <span>{emoji}</span>{title}
      </h5>
      {children}
    </div>
  );

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <Section title={t('settings.notif.socialTitle') || "Social & Partners"} emoji="🤝">
        <Toggle keyName="partnerRequests" label={t('settings.notif.partnerRequests') || "Partner requests"} desc={t('settings.notif.partnerRequestsDesc') || "When someone sends you a partner request"} />
        <Toggle keyName="partnerRequests" label={t('settings.notif.requestAccepted') || "Request accepted"} desc={t('settings.notif.requestAcceptedDesc') || "When someone accepts your partner request"} />
      </Section>

      <Section title={t('settings.notif.messagesTitle') || "Messages"} emoji="💬">
        <Toggle keyName="messages" label={t('settings.notif.newMessages') || "New messages"} desc={t('settings.notif.newMessagesDesc') || "When you receive a new message"} />
      </Section>

      <Section title={t('settings.notif.sessionsTitle') || "Study Sessions"} emoji="📅">
        <Toggle keyName="sessionInvites" label={t('settings.notif.sessionInvites') || "Session invitations"} desc={t('settings.notif.sessionInvitesDesc') || "When you're invited to join a study session"} />
        <Toggle keyName="sessionReminders" label={t('settings.notif.sessionReminders') || "Session reminders"} desc={t('settings.notif.sessionRemindersDesc') || "Reminders before your sessions start"} />
        <Toggle keyName="sessionReminders" label={t('settings.notif.sessionStarting') || "Session starting now"} desc={t('settings.notif.sessionStartingDesc') || "Instant alert when a session is about to begin"} />
      </Section>

      <Section title={t('settings.notif.notesTitle') || "Notes Activity"} emoji="📝">
        <Toggle keyName="notesInteractions" label={t('settings.notif.likes') || "Likes"} desc={t('settings.notif.likesDesc') || "When someone likes your notes"} />
        <Toggle keyName="notesInteractions" label={t('settings.notif.comments') || "Comments"} desc={t('settings.notif.commentsDesc') || "When someone comments on your notes"} />
      </Section>

      <Section title={t('settings.notif.progressTitle') || "Progress"} emoji="📊">
        <Toggle keyName="activityAlerts" label={t('settings.notif.streakReminder') || "Study streak reminder"} desc={t('settings.notif.streakReminderDesc') || "Daily reminder to maintain your streak"} />
        <Toggle keyName="activityAlerts" label={t('settings.notif.streakWarning') || "Streak at risk warning"} desc={t('settings.notif.streakWarningDesc') || "Alert when your streak is about to reset"} />
      </Section>

      <Section title={t('settings.notif.securityTitle') || "Security"} emoji="🔒">
        <Toggle keyName="systemAlerts" label={t('settings.notif.loginAlerts') || "Login alerts"} desc={t('settings.notif.loginAlertsDesc') || "Notify when a new device logs into your account"} />
      </Section>

      {/* Email */}
      <div className="glass-element p-5">
        <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span>📧</span>{t('settings.notif.emailTitle') || "Email Notifications"}
        </h5>
        <Toggle keyName="email" label={t('settings.notif.emailDesc') || "Send important notifications by email"} desc={t('settings.notif.emailSubDesc') || "Receive partner requests, alerts and session invites via email"} />
      </div>

      {/* Sound & Visual */}
      <div className="glass-element p-5">
        <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span>🔊</span>{t('settings.notif.soundTitle') || "Sound & Visual"}
        </h5>
        <Toggle keyName="soundEnabled" label={t('settings.notif.playSounds') || "Play sounds"} desc={t('settings.notif.playSoundsDesc') || "Play a sound when a notification arrives"} />
        <div className="flex items-center justify-between py-3">
          <div className="flex-1 pr-4">
            <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{t('settings.notif.browserNotifs') || "Browser notifications"}</p>
            <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{t('settings.notif.browserNotifsDesc') || "Show system notifications even when the tab is in the background"}</p>
          </div>
          <button
            onClick={async () => {
              if (typeof window !== 'undefined' && 'Notification' in window) {
                if (Notification.permission === 'default') {
                  const perm = await Notification.requestPermission();
                  if (perm === 'granted') onNotifChange('browserEnabled', true);
                } else if (Notification.permission === 'granted') {
                  onNotifChange('browserEnabled', !notifications.browserEnabled);
                } else {
                  alert('Browser notifications are blocked. Please enable them in your browser settings.');
                }
              }
            }}
            className={`relative flex-shrink-0 inline-flex h-6 w-11 items-center rounded-full transition-colors ${notifications.browserEnabled ? 'bg-brown-600' : 'bg-brown-300 dark:bg-brown-600'
              }`}
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${notifications.browserEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationsTab;
