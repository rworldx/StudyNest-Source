import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import { usePartners } from '../../hooks/usePartners';
import { ModalShell } from './ModalShell';

export interface PartnerPickerUser {
  id: string;
  username: string;
  nickname?: string;
  profileImage?: string;
}

interface PartnerPickerModalProps {
  initialSelected: string[];
  onClose: () => void;
  onDone: (selectedIds: string[]) => void;
}

const PartnerPickerModal: React.FC<PartnerPickerModalProps> = ({ initialSelected, onClose, onDone }) => {
  const { t } = useLanguage();
  const [selectedMap, setSelectedMap] = useState<Record<string, PartnerPickerUser>>({});
  const [query, setQuery] = useState('');

  const { partners: partnerList = [], isLoading: loading } = usePartners();
  
  const partners = useMemo(() => (partnerList || []).map(u => ({
    id: u._id || u.id || '',
    username: u.username || 'User',
    nickname: u.nickname || u.username || 'User',
    profileImage: u.profileImage || u.avatar || ''
  })), [partnerList]);


  useEffect(() => {
    const initMap: Record<string, PartnerPickerUser> = {};
    for (const u of partners) {
      if (initialSelected.includes(u.id)) initMap[u.id] = u;
    }
    setSelectedMap(initMap);
  }, [partners, initialSelected]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return partners;
    return partners.filter(p =>
      (p.username || '').toLowerCase().includes(term) ||
      (p.nickname || '').toLowerCase().includes(term)
    );
  }, [partners, query]);

  const toggle = useCallback((u: PartnerPickerUser) => {
    setSelectedMap(prev => {
      const next = { ...prev };
      if (next[u.id]) delete next[u.id];
      else next[u.id] = u;
      return next;
    });
  }, []);

  const selectedCount = Object.keys(selectedMap).length;

  return (
    <ModalShell
      isOpen={true} // Controlled by parent
      onClose={onClose}
      title={t('notes.selectSpecificPeople') || 'Select People'}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col h-full max-h-[70vh]">
        {/* Subheader info moved from original header area */}
        <p className="text-xs text-brown-500 dark:text-white/50 mb-4 px-1">
          {selectedCount > 0 ? `${selectedCount} selected` : t('notes.choosePartners') || 'Choose from your partners'}
        </p>

        {/* Search */}
        <div className="mb-4 relative">
          <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-brown-400 dark:text-white/40" />
          <input
            className="w-full pl-12 pr-4 py-3 bg-brown-50 dark:bg-white/5 border border-brown-200 dark:border-white/10 rounded-xl text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all font-medium"
            placeholder={t('notes.searchPartners') || 'Search by name or username...'}
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        {selectedCount > 0 && (
          <div className="flex flex-wrap gap-2 mb-4 scrollbar-none overflow-x-auto pb-1">
            {Object.values(selectedMap).map(m => (
              <span
                key={m.id}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-brown-500 text-white rounded-full text-sm font-medium animate-in fade-in scale-in-95 duration-200"
              >
                <span>{m.nickname || m.username}</span>
                <button
                  onClick={() => toggle(m)}
                  className="w-4 h-4 rounded-full bg-white/20 hover:bg-white/40 flex items-center justify-center transition-colors"
                >
                  <Icon name="x" className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Partners list */}
        <div className="flex-1 overflow-y-auto min-h-0 space-y-2 pr-1 custom-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-brown-200 dark:border-white/20 border-t-brown-600 dark:border-t-white rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 bg-brown-50/50 dark:bg-white/5 rounded-3xl border-2 border-dashed border-brown-100 dark:border-white/5">
              <Icon name="users" className="h-12 w-12 mx-auto text-brown-300 dark:text-white/20 mb-3" />
              <p className="text-sm text-brown-500 dark:text-white/50 font-medium">
                {query
                  ? (t('notes.noPartnersFound') || 'No partners found')
                  : (t('notes.noPartners') || 'No study partners yet')
                }
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(p => {
                const isSel = !!selectedMap[p.id];
                return (
                  <button
                    key={p.id}
                    onClick={() => toggle(p)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl transition-all duration-200 ${isSel
                        ? 'bg-brown-100 dark:bg-brown-800 ring-2 ring-brown-500'
                        : 'bg-white/50 dark:bg-white/5 hover:bg-brown-50 dark:hover:bg-white/10'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 text-white flex items-center justify-center overflow-hidden ring-2 ring-white dark:ring-white/10 shadow-sm">
                        {p.profileImage ? (
                          <img src={p.profileImage} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-semibold text-lg">{(p.nickname || p.username)[0]?.toUpperCase()}</span>
                        )}
                      </div>
                      <div className="text-left">
                        <div className="font-bold text-sm text-brown-900 dark:text-white">{p.nickname || p.username}</div>
                        <div className="text-[11px] text-brown-400 dark:text-white/40 font-medium">@{p.username}</div>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSel
                        ? 'bg-brown-500 border-brown-500 text-white shadow-md'
                        : 'border-brown-200 dark:border-white/20'
                      }`}>
                      {isSel && <Icon name="check" className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button
            onClick={() => onDone(Object.keys(selectedMap))}
            disabled={selectedCount === 0}
            className="flex-1 py-3 bg-gradient-to-r from-brown-500 to-brown-600 text-white rounded-2xl font-bold shadow-lg shadow-brown-500/25 hover:shadow-brown-500/40 transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none"
          >
            {t('common.done') || 'Done'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default PartnerPickerModal;
