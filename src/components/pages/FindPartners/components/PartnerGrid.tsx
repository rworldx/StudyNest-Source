import React from 'react';
import Icon from '../../../ui/Icon';
import { PartnerGridSkeleton } from '../../../common/Skeletons';
import DataRegion from '../../../common/DataRegion';
import PartnerCard from './PartnerCard';
import { User } from '../../../../types';

interface PartnerGridProps {
  displayedUsers: User[];
  sortedUsersCount: number;
  currentUserId?: string;
  isGridLoading: boolean;
  isLoading: boolean;
  hasMore: boolean;
  loadMoreRef: React.RefCallback<HTMLElement>;
  onPartnerAction: (userId: string, action: 'request' | 'remove' | 'accept' | 'reject') => void;
  onViewProfile: (userId: string, username?: string) => void;
  resetFilters: () => void;
  t: (key: string) => string;
}

const PartnerGrid: React.FC<PartnerGridProps> = ({
  displayedUsers, sortedUsersCount, currentUserId,
  isGridLoading, isLoading, hasMore, loadMoreRef,
  onPartnerAction, onViewProfile, resetFilters, t,
}) => (
  <>
    <DataRegion
      isLoading={isGridLoading || isLoading}
      hasData={sortedUsersCount > 0}
      skeleton={
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          <PartnerGridSkeleton />
        </div>
      }
      empty={
        <div className="glass-content-card text-center py-16">
          <Icon name="search" className="h-16 w-16 mx-auto mb-4 text-brown-400 dark:text-white/30" />
          <h3 className="text-xl font-semibold text-brown-800 dark:text-white mb-2">{t('partners.noPartnersFound')}</h3>
          <p className="text-brown-500 dark:text-white/50 mb-6">{t('partners.adjustSearchCriteria')}</p>
          <button
            onClick={resetFilters}
            className="px-6 py-2.5 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-colors"
          >
            {t('partners.clearFilters')}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {displayedUsers.map((partner) => (
          <PartnerCard
            key={partner.id || `${partner.username}_${partner.nickname}`}
            user={partner}
            currentUserId={currentUserId}
            onPartnerAction={onPartnerAction}
            onViewProfile={(userId, username) => onViewProfile(userId, username)}
            t={t}
            hideActions={partner.id === currentUserId}
          />
        ))}
      </div>
    </DataRegion>

    {!isGridLoading && (hasMore || isLoading) && <div ref={loadMoreRef} className="load-trigger h-6" />}
  </>
);

export default PartnerGrid;
