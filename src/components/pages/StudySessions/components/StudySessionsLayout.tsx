import React from 'react';
import Icon, { IconName } from '../../../ui/Icon';
import { MainSection, SubTab, SessionFilters } from '../types';

interface StudySessionsHeaderProps {
  t: (key: string) => string;
  setShowInfoModal: (val: boolean) => void;
}

export const StudySessionsHeader: React.FC<StudySessionsHeaderProps> = ({ t, setShowInfoModal }) => (
  <div className="page-glass-header flex items-center justify-between">
    <div>
      <h1>{t('sessions.studySessions')}</h1>
      <p>{t('sessions.subtitle')}</p>
    </div>

    <button
      onClick={() => setShowInfoModal(true)}
      className="glass-inset-btn flex items-center gap-2"
    >
      <Icon name="question" className="h-4 w-4" />
      <span className="hidden sm:inline">{t('sessions.learnDifference')}</span>
    </button>
  </div>
);

interface StudySessionsStatsProps {
  t: (key: string) => string;
  totalHoursThisWeek: number;
  daysStudied: number;
  mySessionsCount: number;
  activeLiveCount: number;
  upcomingCount: number;
}

export const StudySessionsStats: React.FC<StudySessionsStatsProps> = ({ 
  t, 
  totalHoursThisWeek, 
  daysStudied, 
  mySessionsCount,
  activeLiveCount,
  upcomingCount
}) => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="glass-stats-card flex items-center justify-between">
        <div>
          <p className="text-xs text-brown-500 dark:text-white/50 font-medium">{t('sessions.thisWeek')}</p>
          <p className="text-2xl font-bold text-brown-900 dark:text-white">{totalHoursThisWeek}h</p>
          <p className="text-xs text-brown-400 dark:text-white/40">{t('common.totalHours')}</p>
        </div>
        <Icon name="clock" className="h-8 w-8 text-brown-500 dark:text-white/30" />
      </div>

      <div className="glass-stats-card flex items-center justify-between">
        <div>
          <p className="text-xs text-brown-500 dark:text-white/50 font-medium">{t('sessions.studyDays')}</p>
          <p className="text-2xl font-bold text-brown-900 dark:text-white">{daysStudied}</p>
          <p className="text-xs text-brown-400 dark:text-white/40">{t('common.daysStudied')}</p>
        </div>
        <Icon name="calendar-days" className="h-8 w-8 text-brown-500 dark:text-white/30" />
      </div>

      <div className="glass-stats-card flex items-center justify-between">
        <div>
          <p className="text-xs text-brown-500 dark:text-white/50 font-medium">{t('sessions.sessions')}</p>
          <p className="text-2xl font-bold text-brown-900 dark:text-white">{mySessionsCount}</p>
          <p className="text-xs text-brown-400 dark:text-white/40">{t('sessions.createdByYou')}</p>
        </div>
        <Icon name="users" className="h-8 w-8 text-brown-500 dark:text-white/30" />
      </div>
    </div>

    <div className="flex items-center gap-4 text-sm text-brown-500 dark:text-white/60">
      <span className="flex items-center gap-1">
        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
        {activeLiveCount} {t('sessions.liveCount')}
      </span>
      <span className="flex items-center gap-1">
        <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
        {upcomingCount} {t('sessions.upcomingCount')}
      </span>
    </div>
  </div>
);

interface StudySessionsNavigationProps {
  activeSection: MainSection;
  setActiveSection: (section: MainSection) => void;
  activeSubTab: SubTab;
  setActiveSubTab: (tab: SubTab) => void;
  availableSubTabs: SubTab[];
  sectionCounts?: { public: number; partner: number; 'my-sessions': number };
  subTabCounts?: { active: number; upcoming: number; past: number };
  t: (key: string) => string;
}

export const StudySessionsNavigation: React.FC<StudySessionsNavigationProps> = ({
  activeSection,
  setActiveSection,
  activeSubTab,
  setActiveSubTab,
  availableSubTabs,
  sectionCounts,
  subTabCounts,
  t,
}) => (
  <div className="glass-content-card !p-0 overflow-hidden">
    <div className="flex border-b border-white/10 dark:border-white/5">
      {[
        { key: 'public', label: t('sessions.publicSessions'), icon: 'globe', color: 'text-blue-500', description: t('sessions.publicSessionsDesc') },
        { key: 'partner', label: t('sessions.partnersSessions'), icon: 'users', color: 'text-green-500', description: t('sessions.partnerSessionsDesc') },
        { key: 'my-sessions', label: t('sessions.mySessions'), icon: 'user', color: 'text-purple-500', description: t('sessions.mySessionsDesc') }
      ].map((section) => (
        <button
          key={section.key}
          onClick={() => {
            setActiveSection(section.key as MainSection);
            setActiveSubTab('active');
          }}
          className={`flex-1 px-4 py-4 text-center font-medium transition-colors relative ${activeSection === section.key
            ? 'text-brown-600 dark:text-brown-400 border-b-2 border-brown-600 dark:border-brown-400 bg-brown-50 dark:bg-brown-700'
            : 'text-brown-500 dark:text-brown-500 hover:text-brown-600 dark:hover:text-brown-400 hover:bg-brown-50/50 dark:hover:bg-brown-700/30'
            }`}
        >
          <div className="flex flex-col items-center space-y-1.5">
            <div className="flex items-center space-x-2">
              <Icon name={section.icon as IconName} className={`h-5 w-5 ${section.color}`} />
              <span className="text-base font-semibold">{section.label}</span>
              {sectionCounts && sectionCounts[section.key as keyof typeof sectionCounts] > 0 && (
                <span className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[10px] font-bold rounded-full ${
                  activeSection === section.key
                    ? 'bg-white/20 text-white'
                    : 'bg-brown-200 dark:bg-brown-600 text-brown-700 dark:text-brown-200'
                }`}>
                  {sectionCounts[section.key as keyof typeof sectionCounts]}
                </span>
              )}
            </div>
            <span className={`text-xs max-w-[180px] leading-tight ${activeSection === section.key
              ? 'text-brown-500 dark:text-brown-400'
              : 'text-brown-400 dark:text-brown-500'
              }`}>
              {section.description}
            </span>
          </div>
        </button>
      ))}
    </div>

    <div className="border-b border-brown-200 dark:border-brown-700 bg-brown-50/50 dark:bg-brown-700/50">
      <div className="flex px-4">
        {availableSubTabs.map((tab) => {
          const tabConfig = {
            active: { label: t('sessions.tabActive'), icon: 'radio', color: 'text-red-500' },
            upcoming: { label: t('sessions.tabUpcoming'), icon: 'clock', color: 'text-yellow-500' },
            past: { label: t('sessions.tabPast'), icon: 'calendar-days', color: 'text-gray-500' }
          } as const;
          const config = tabConfig[tab];

          return (
            <button
              key={tab}
              onClick={() => setActiveSubTab(tab)}
              className={`flex-1 px-4 py-3 text-center font-medium transition-colors relative ${activeSubTab === tab
                ? 'text-brown-700 dark:text-brown-300 border-b-2 border-brown-600 dark:border-brown-400'
                : 'text-brown-500 dark:text-brown-500 hover:text-brown-600 dark:hover:text-brown-400'
                }`}
            >
              <div className="flex items-center justify-center space-x-2">
                <Icon name={config.icon as IconName} className={`h-4 w-4 ${config.color}`} />
                <span className="text-sm">{config.label}</span>
                {subTabCounts && subTabCounts[tab] > 0 && (
                  <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full ${
                    activeSubTab === tab
                      ? 'bg-brown-600 dark:bg-brown-400 text-white dark:text-brown-900'
                      : 'bg-brown-200 dark:bg-brown-600 text-brown-600 dark:text-brown-200'
                  }`}>
                    {subTabCounts[tab]}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

interface StudySessionsFiltersProps {
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  filters: SessionFilters;
  setFilters: (f: SessionFilters | ((prev: SessionFilters) => SessionFilters)) => void;
  t: (key: string) => string;
}

export const StudySessionsFilters: React.FC<StudySessionsFiltersProps> = ({
  searchTerm,
  setSearchTerm,
  filters,
  setFilters,
  t,
}) => (
  <div className="p-6 bg-white/40 dark:bg-white/5 rounded-b-2xl border-x border-b border-white/10 dark:border-white/5">
    <div className="flex flex-col md:flex-row gap-4">
      <div className="flex-1 relative glass-form">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-brown-700 dark:text-gray-300 z-10 pointer-events-none" />
        <input
          type="text"
          placeholder={t('sessions.searchSessionsPlaceholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full py-3 pr-4 glass-input rounded-lg focus:ring-2 focus:ring-brown-500"
          style={{ paddingLeft: '42px' }}
        />
      </div>

      <input
        type="date"
        value={filters.date}
        onChange={(e) => setFilters((prev) => ({ ...prev, date: e.target.value }))}
        className="glass-input rounded-lg focus:ring-2 focus:ring-brown-500 px-3 py-2"
      />
    </div>
  </div>
);
