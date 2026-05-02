import React from 'react';
import Icon from '../../ui/Icon';

interface HelpSupportTabProps {
  onShowHelpModal: (content: { title: string; subtitle: string; description: string }) => void;
  t: (key: string) => string;
}

const HelpSupportTab: React.FC<HelpSupportTabProps> = ({ onShowHelpModal, t }) => {
  const helpItems = [
    { emoji: '🚀', title: t('help.gettingStarted'), desc: t('help.gettingStartedDesc'), subtitle: t('help.gettingStartedSubtitle'), content: t('help.gettingStartedContent') },
    { emoji: '💬', title: t('help.contactSupport'), desc: t('help.contactSupportDesc'), subtitle: t('help.contactSupportSubtitle'), content: t('help.contactSupportContent') },
    { emoji: '🐛', title: t('help.reportProblem'), desc: t('help.reportProblemDesc'), subtitle: t('help.reportProblemSubtitle'), content: t('help.reportProblemContent') },
    { emoji: '📜', title: t('help.privacyPolicy'), desc: t('help.privacyPolicyDesc'), subtitle: t('help.privacyPolicySubtitle'), content: t('help.privacyPolicyContent') },
  ];

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="glass-element p-5">
        <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <span>❓</span>{t('settings.supportTitle') || "Support & Resources"}
        </h5>
        {helpItems.map((item, i) => (
          <button
            key={i}
            onClick={() => { onShowHelpModal({ title: `${item.emoji} ${item.title}`, subtitle: item.subtitle, description: item.content }); }}
            className="w-full flex items-center gap-3 py-3 border-b border-brown-100 dark:border-brown-700 last:border-0 text-left group"
          >
            <span className="text-xl flex-shrink-0">{item.emoji}</span>
            <div className="flex-1">
              <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{item.title}</p>
              <p className="text-xs text-brown-500 dark:text-brown-400 mt-0.5">{item.desc}</p>
            </div>
            <Icon name="chevron-right" className="h-4 w-4 text-brown-400 group-hover:text-brown-600 dark:group-hover:text-brown-300 transition-colors flex-shrink-0" />
          </button>
        ))}
      </div>

      <div className="glass-element p-5 text-center">
        <p className="text-xs text-brown-400 dark:text-brown-500">StudyNest v1.0.0</p>
        <p className="text-xs text-brown-400 dark:text-brown-500 mt-0.5">© 2026 StudyNest. {t('landing.allRightsReserved')}</p>
      </div>
    </div>
  );
};

export default HelpSupportTab;
