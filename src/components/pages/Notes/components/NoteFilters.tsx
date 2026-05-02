import React from 'react';
import Icon from '../../../ui/Icon';

interface NoteFiltersProps {
  activeTab: 'all' | 'my-notes' | 'partners-notes';
  setActiveTab: (tab: 'all' | 'my-notes' | 'partners-notes') => void;
  searchTerm: string;
  setSearchTerm: (v: string) => void;
  t: (key: string) => string;
}

const NoteFilters: React.FC<NoteFiltersProps> = ({ activeTab, setActiveTab, searchTerm, setSearchTerm, t }) => (
  <div className="glass-filter-bar flex-col sm:flex-row gap-4">
    <div className="flex gap-2 overflow-x-auto">
      <button
        onClick={() => setActiveTab('all')}
        className={`glass-inset-btn whitespace-nowrap ${activeTab === 'all' ? 'active' : ''}`}
      >
        {t('notes.allNotes') || 'All'}
      </button>
      <button
        onClick={() => setActiveTab('my-notes')}
        className={`glass-inset-btn whitespace-nowrap ${activeTab === 'my-notes' ? 'active' : ''}`}
      >
        {t('notes.myNotes') || 'My Notes'}
      </button>
      <button
        onClick={() => setActiveTab('partners-notes')}
        className={`glass-inset-btn whitespace-nowrap ${activeTab === 'partners-notes' ? 'active' : ''}`}
      >
        {t('notes.partnersNotes') || "Partners' Notes"}
      </button>
    </div>
    <div className="flex-1 relative">
      <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brown-500 dark:text-white/50" />
      <input
        type="text"
        placeholder={t('notes.searchPlaceholder') || 'Search notes...'}
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="w-full pl-10 pr-4 py-2.5 bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-xl text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 outline-none focus:outline-none ring-0 focus:ring-0 focus:ring-transparent focus:border-white/20 transition-colors caret-brown-900 dark:caret-white"
      />
    </div>
  </div>
);

export default NoteFilters;
