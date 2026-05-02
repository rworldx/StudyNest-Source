import React from 'react';
import { NavigateFunction } from 'react-router-dom';
import Icon from '../../../ui/Icon';
import { User as AppUser } from '../../../../types';

interface PartnersListProps {
  partners: AppUser[];
  isPartnersLoading: boolean;
  t: (key: string) => string;
  navigate: NavigateFunction;
}

const PartnersList: React.FC<PartnersListProps> = ({ partners, isPartnersLoading, t, navigate }) => (
  <div className="space-y-6">
    <div className="glass-element p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-brown-900 dark:text-brown-100">{t('nav.partners')}</h3>
        <div className="p-2 rounded-lg bg-brown-100 dark:bg-brown-800/50">
          <Icon name="users" className="h-5 w-5 text-brown-600 dark:text-brown-400" />
        </div>
      </div>

      {isPartnersLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brown-600 mx-auto"></div>
          <p className="text-brown-600 dark:text-brown-400 mt-4">{t('common.loading')}</p>
        </div>
      ) : partners.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {partners.map((partner) => (
            <div
              key={partner.id}
              onClick={() => navigate(`/profile/${partner.id}`)}
              className="group relative flex items-center gap-4 p-4 rounded-xl border border-brown-100 dark:border-brown-700 bg-white/50 dark:bg-brown-900/20 hover:border-brown-300 dark:hover:border-brown-600 hover:shadow-md transition-all cursor-pointer min-w-0"
            >
              <div className="relative flex-shrink-0">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white overflow-hidden ring-2 ring-white dark:ring-brown-800">
                  {partner.avatar ? (
                    <img
                      src={partner.avatar || partner.profileImage}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                      alt={partner.nickname || partner.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (partner.nickname || partner.username || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                {partner.isOnline && (
                  <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white dark:border-brown-800 rounded-full"></span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-brown-900 dark:text-brown-100 truncate block group-hover:text-brown-600 dark:group-hover:text-brown-400 transition-colors">
                  {partner.nickname || partner.username}
                </h4>
                <p className="text-xs text-brown-500 dark:text-brown-400 truncate block">@{partner.username}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-brown-100 dark:bg-brown-800 text-brown-600 dark:text-brown-400 font-medium capitalize">
                    {partner.level || 'Intermediate'}
                  </span>
                  {partner.matchPercentage && (
                    <span className="text-[10px] text-green-600 dark:text-green-400 font-bold">
                      {partner.matchPercentage}%
                    </span>
                  )}
                </div>
              </div>
              <div className="text-brown-400 group-hover:text-brown-600 transition-colors">
                <Icon name="chevron-right" className="h-4 w-4" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-brown-50 dark:bg-brown-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Icon name="users" className="h-8 w-8 text-brown-300 dark:text-brown-600" />
          </div>
          <h3 className="text-lg font-semibold text-brown-900 dark:text-brown-100 mb-2">{t('profile.noPartnersYet')}</h3>
          <p className="text-brown-600 dark:text-brown-400 max-w-xs mx-auto">{t('profile.findPartnersToConnect')}</p>
          <button
            onClick={() => navigate('/dashboard?tab=find-partners')}
            className="mt-6 px-6 py-2.5 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-all font-medium"
          >
            {t('partners.discoverPartners') || 'Discover Partners'}
          </button>
        </div>
      )}
    </div>
  </div>
);

export default PartnersList;
