import React from 'react';
import Icon from '../../ui/Icon';
import UserProfileSlideOver from '../../common/UserProfileSlideOver';
import { usePartnerDiscovery } from './hooks/usePartnerDiscovery';
import FiltersPanel from './components/FiltersPanel';
import PartnerGrid from './components/PartnerGrid';

const FindPartners: React.FC = () => {
  const d = usePartnerDiscovery();

  if (d.error) {
    return (
      <div className="page-glass-wrapper">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-red-500 mb-4">{d.error?.message || d.t('common.anErrorOccurred')}</p>
            <button
              onClick={() => d.reset()}
              className="px-4 py-2 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-colors"
            >
              {d.t('common.tryAgain')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-glass-wrapper">
      {/* Header */}
      <div className="page-glass-header">
        <h1>{d.t('partners.discoverPartners') || d.t('partners.findStudyPartners')}</h1>
        <p>{d.t('landing.connectWithStudents')}</p>
      </div>

      {/* Search and Filters */}
      <div className="glass-filter-bar flex-col">
        <div className="flex flex-col md:flex-row gap-3 w-full">
          {/* Search */}
          <div className="flex-1 relative">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-brown-500 dark:text-white/50" />
            <input
              type="text"
              placeholder={d.t('partners.searchByNickname')}
              value={d.searchTerm}
              onChange={(e) => d.setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white/10 dark:bg-white/5 border border-white/10 dark:border-white/5 rounded-xl text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 focus:outline-none focus:border-white/20 transition-colors"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => d.setShowFilters(!d.showFilters)}
            className={`glass-inset-btn flex items-center gap-2 ${d.showFilters ? 'active' : ''}`}
          >
            <Icon name="filter" className="h-5 w-5" />
            {d.t('partners.filters')}
          </button>
          {d.showFilters && (
            <button
              onClick={d.resetFilters}
              className="glass-inset-btn flex items-center gap-2"
              title="Clear Filters"
            >
              <Icon name="no-symbol" className="h-5 w-5" />
              {d.t('partners.clearFilters')}
            </button>
          )}
        </div>

        {/* Expanded Filters */}
        {d.showFilters && (
          <FiltersPanel
            filters={d.filters}
            updateFilter={d.updateFilter}
            orderedCountryNames={d.orderedCountryNames}
            t={d.t}
          />
        )}
      </div>

      {/* Results Count */}
      <div className="text-sm text-brown-500 dark:text-white/50">
        {d.t('partners.foundCount').replace('{count}', String(d.sortedUsers.length))}
        {d.searchTerm && ` "${d.searchTerm}"`}
      </div>

      {/* Users Grid */}
      <PartnerGrid
        displayedUsers={d.displayedUsers}
        sortedUsersCount={d.sortedUsers.length}
        currentUserId={d.user?.id}
        isGridLoading={d.isGridLoading}
        isLoading={d.isLoading}
        hasMore={d.hasMore}
        loadMoreRef={d.loadMoreRef}
        onPartnerAction={d.handlePartnerAction}
        onViewProfile={(userId, username) => {
          d.setViewingProfileId(userId);
          d.setViewingUsername(username || null);
        }}
        resetFilters={d.resetFilters}
        t={d.t}
      />

      {/* User Profile Slide-Over */}
      <UserProfileSlideOver
        isOpen={!!(d.viewingProfileId || d.viewingUsername)}
        userId={d.viewingProfileId}
        username={d.viewingUsername}
        onClose={() => {
          d.setViewingProfileId(null);
          d.setViewingUsername(null);
        }}
      />
    </div>
  );
};

export default FindPartners;
