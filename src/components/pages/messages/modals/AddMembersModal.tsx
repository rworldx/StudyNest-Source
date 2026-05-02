import React from 'react';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { usePartners } from '../../../../hooks/usePartners';
import { dataService } from '../../../../services/dataService';
import Icon from '../../../ui/Icon';
import { ModalShell } from '../../../common/ModalShell';

interface AddMembersModalProps {
  conversationId: string;
  existingMemberIds: string[];
  onClose: () => void;
  onAdded: () => void;
}

const AddMembersModal: React.FC<AddMembersModalProps> = ({ conversationId, existingMemberIds, onClose, onAdded }) => {
  const { t } = useLanguage();
  const [selected, setSelected] = React.useState<Record<string, { id: string; username: string; nickname?: string }>>({});
  const [query, setQuery] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  
  const { partners: partnerList = [] } = usePartners();
  const partners = React.useMemo(() => (partnerList || []).map(u => ({
    id: u._id || u.id || '',
    username: u.username || 'User',
    nickname: u.nickname || u.username || 'User'
  })), [partnerList]);

  const filtered = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = partners.filter(p => !existingMemberIds.includes(p.id));
    
    if (!term) return list;
    return list.filter((p) => 
      (p.username || '').toLowerCase().includes(term) || 
      (p.nickname || '').toLowerCase().includes(term)
    );
  }, [partners, query, existingMemberIds]);

  const toggle = (u: { id: string; username: string; nickname?: string }) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[u.id]) delete next[u.id]; else next[u.id] = u;
      return next;
    });
  };

  const handleDone = async () => {
    if (Object.keys(selected).length === 0) return;
    setSaving(true);
    try {
      await dataService.addGroupMembers(conversationId, Object.keys(selected));
      onAdded();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={t('messages.addMembers') || 'Add Members'}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Search and Selection */}
        <div className="space-y-4">
          <div className="relative group">
            <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-brown-400 group-focus-within:text-brown-600 transition-colors" />
            <input
              className="w-full pl-12 pr-4 py-4 glass-input rounded-2xl focus:ring-2 focus:ring-brown-500 text-brown-900 dark:text-white font-medium"
              placeholder={t('messages.searchByUsername') || 'Search by username or nickname...'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {Object.keys(selected).length > 0 && (
            <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto p-1 custom-scrollbar">
              {Object.values(selected).map((m) => (
                <div key={m.id} className="flex items-center gap-2 px-3 py-1.5 bg-brown-600 text-white rounded-full text-xs font-bold animate-in zoom-in-95 duration-200">
                  <span>{m.nickname || m.username}</span>
                  <button onClick={() => toggle(m)} className="hover:scale-110 transition-transform">
                    <Icon name="x" className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-2">
            {filtered.map((p) => {
              const isSel = !!selected[p.id];
              return (
                <button 
                  key={p.id} 
                  onClick={() => toggle(p)} 
                  className={`w-full flex items-center justify-between p-4 rounded-2xl border-2 transition-all group ${isSel 
                    ? 'border-brown-600 bg-brown-500/5 dark:bg-brown-500/10' 
                    : 'border-white/20 dark:border-white/10 bg-white/40 dark:bg-white/5 hover:bg-white/60 dark:hover:bg-white/10'}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-[1.25rem] bg-gradient-to-br from-brown-400 to-brown-600 text-white flex items-center justify-center font-black text-lg shadow-sm transition-transform group-hover:scale-105">
                      {(p.nickname || p.username || 'U')[0]}
                    </div>
                    <div className="text-left">
                      <div className="font-black text-brown-900 dark:text-white leading-tight">{p.nickname || p.username}</div>
                      <div className="text-xs font-bold text-brown-500 dark:text-brown-400 tracking-wider">@{p.username}</div>
                    </div>
                  </div>
                  <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${isSel ? 'bg-brown-600 border-brown-600' : 'border-brown-200 dark:border-brown-700'}`}>
                    {isSel && <Icon name="check" className="h-5 w-5 text-white" />}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="text-center py-10 bg-white/40 dark:bg-white/5 rounded-3xl border border-white/20 dark:border-white/10">
                <Icon name="users" className="h-10 w-10 text-brown-300 dark:text-brown-600 mx-auto mb-3" />
                <div className="text-brown-500 dark:text-brown-400 font-bold">
                  {t('common.noResults') || 'No partners found'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-4">
          <button 
            onClick={onClose}
            className="flex-1 py-4 px-4 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-700 dark:text-brown-300 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button 
            onClick={handleDone} 
            disabled={Object.keys(selected).length === 0 || saving} 
            className="flex-[1.5] py-4 px-4 rounded-2xl bg-gradient-to-r from-brown-600 to-brown-700 text-white font-black text-lg transition-all shadow-xl shadow-brown-600/25 hover:shadow-brown-600/40 active:scale-95 disabled:opacity-50 disabled:translate-y-0"
          >
            {saving ? (
              <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div>
            ) : (
              t('common.done') || 'Done'
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default AddMembersModal;
