import React from 'react';
import Icon from '../../../ui/Icon';
import { PartnerRequest } from '../../../../types';

interface ProfileTabsProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOwnProfile: boolean;
  partnerRequests: PartnerRequest[];
  partnerCount?: number;
  t: (key: string) => string;
}

const ProfileTabs: React.FC<ProfileTabsProps> = ({ activeTab, setActiveTab, isOwnProfile, partnerRequests, partnerCount, t }) => {
  const tabs = [
    { id: 'profile', label: t('nav.profile') },
    { id: 'partners', label: t('nav.partners') },
    ...(isOwnProfile ? [{ id: 'partner-requests', label: t('profile.partnerRequests') }] : []),
  ];
  const index = Math.max(0, tabs.findIndex((tb) => tb.id === activeTab));
  const segment = 100 / Math.max(1, tabs.length);

  return (
    <div className="glass-element p-2">
      <div className="relative rounded-xl overflow-hidden bg-white/50 dark:bg-brown-700/40 ring-1 ring-brown-200/60 dark:ring-brown-700/60 backdrop-blur-sm">
        <div
          className="absolute top-0 bottom-0 left-0 bg-gradient-brown transition-transform duration-300 ease-out will-change-transform"
          style={{ width: `${segment}%`, transform: `translateX(${index * 100}%)` }}
        />
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tb) => (
            <button
              key={tb.id}
              onClick={() => setActiveTab(tb.id)}
              className={`relative z-[1] text-sm sm:text-base py-3 px-3 font-medium transition-all duration-200 ${activeTab === tb.id
                ? 'text-white'
                : 'text-brown-800 dark:text-brown-200 hover:text-brown-900 dark:hover:text-brown-100'
                } active:scale-[0.98]`}
            >
              <span className="inline-flex items-center gap-2">
                {tb.id === 'profile' && <Icon name="user" className="h-4 w-4" />}
                {tb.id === 'partners' && <Icon name="users" className="h-4 w-4" />}
                {tb.id === 'partner-requests' && <Icon name="envelope" className="h-4 w-4" />}
                {tb.label}
                {tb.id === 'partners' && partnerCount != null && partnerCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[10px] font-bold rounded-full bg-brown-600/80 text-white">{partnerCount}</span>
                )}
                {tb.id === 'partner-requests' && partnerRequests.length > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 text-xs rounded-full bg-red-500 text-white animate-pulse shadow shadow-red-500/40">{partnerRequests.length}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ProfileTabs;
