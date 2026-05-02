import React, { useState, useMemo, useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import Icon from '../../../ui/Icon';
import { Chat } from '../../../../types';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import { usePartners } from '../../../../hooks/usePartners';
import { apiService } from '../../../../services/api';
import { dataService } from '../../../../services/dataService';
import { ModalShell } from '../../../common/ModalShell';

// --- SelectMembersModal ---
interface SelectMembersModalProps {
  initialSelected: Record<string, { id: string; username: string; nickname?: string; profileImage?: string }>;

  onClose: () => void;
  onDone: (selected: Record<string, { id: string; username: string; nickname?: string; profileImage?: string }>) => void;
}

const SelectMembersModal: React.FC<SelectMembersModalProps> = ({ initialSelected, onClose, onDone }) => {
  const { t } = useLanguage();
  const { requireVerified } = useRestrictedAction();
  const { partners: partnerList = [], isLoading: loading } = usePartners();
  
  const partners = useMemo(() => (partnerList || []).map(u => ({
    id: u._id || u.id || '',
    username: u.username || 'User',
    nickname: u.nickname || u.username || 'User',
    profileImage: u.profileImage || u.avatar || ''
  })), [partnerList]);


  const [selected, setSelected] = useState<Record<string, { id: string; username: string; nickname?: string; profileImage?: string }>>(initialSelected || {});
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return partners;
    return partners.filter((p) => (p.username || '').toLowerCase().includes(term) || (p.nickname || '').toLowerCase().includes(term));
  }, [partners, query]);

  const toggle = (u: { id: string; username: string; nickname?: string; profileImage?: string }) => {
    if (!requireVerified('sendMessage')) return;
    setSelected((prev) => {
      const next = { ...prev };
      if (next[u.id]) delete next[u.id]; else next[u.id] = u;
      return next;
    });
  };

  const selectedCount = Object.keys(selected).length;

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={t('messages.selectMembers') || 'Select Members'}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto custom-scrollbar -mx-4 sm:-mx-6 px-4 sm:px-6">
          <div className="sticky top-0 bg-white/50 dark:bg-brown-900/50 backdrop-blur-sm z-10 py-4 mb-4 border-b border-brown-100 dark:border-white/5">
            <div className="relative">
              <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-brown-400 dark:text-white/40" />
              <input 
                className="w-full pl-12 pr-4 py-3 bg-brown-50 dark:bg-white/5 border border-brown-200 dark:border-white/10 rounded-xl text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-brown-500/50 transition-all" 
                placeholder={t('messages.searchByUsername') || 'Search by name or username...'} 
                value={query} 
                onChange={(e) => setQuery(e.target.value)} 
              />
            </div>
            {selectedCount > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {Object.values(selected).map((m) => (
                  <span key={m.id} className="flex items-center gap-1.5 px-3 py-1.5 bg-brown-600 text-white rounded-full text-xs font-bold shadow-sm">
                    <span>{m.nickname || m.username}</span>
                    <button onClick={() => toggle(m)} className="w-4 h-4 rounded-full bg-white/20 hover:bg-white/40 flex items-center justify-center transition-colors">
                      <Icon name="x" className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-2 border-brown-200 dark:border-white/20 border-t-brown-600 dark:border-t-white rounded-full animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12">
                <Icon name="users" className="h-12 w-12 mx-auto text-brown-300 dark:text-white/20 mb-3" />
                <p className="text-brown-500 dark:text-white/50">{query ? (t('messages.noPartnersFound') || 'No partners found') : (t('messages.noPartners') || 'No study partners yet')}</p>
              </div>
            ) : (
              <div className="space-y-3 pb-6">
                {filtered.map((p) => {
                  const isSel = !!selected[p.id];
                  return (
                    <button 
                      key={p.id} 
                      onClick={() => toggle(p)} 
                      className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all duration-300 ${isSel ? 'bg-brown-500/10 ring-2 ring-brown-500' : 'bg-white/40 dark:bg-white/5 border border-white/30 dark:border-white/10 hover:bg-brown-50 dark:hover:bg-white/10'}`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full border-2 border-white dark:border-white/10 shadow-sm flex items-center justify-center overflow-hidden flex-shrink-0">
                          {p.profileImage ? (
                            <img src={p.profileImage} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-brown-400 to-brown-600 flex items-center justify-center text-white font-bold text-lg">
                              {(p.nickname || p.username)[0]?.toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="text-left">
                          <div className="font-bold text-brown-900 dark:text-white">{p.nickname || p.username}</div>
                          <div className="text-xs font-medium text-brown-500 dark:text-white/50">@{p.username}</div>
                        </div>
                      </div>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${isSel ? 'bg-brown-600 border-brown-600 text-white scale-110' : 'border-brown-300 dark:border-white/30'}`}>
                        {isSel && <Icon name="check" className="h-3.5 w-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="pt-6 mt-auto flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button
            onClick={() => onDone(selected)}
            disabled={selectedCount === 0}
            className="flex-1 py-3 bg-brown-600 hover:bg-brown-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
          >
            {t('common.done') || 'Done'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

// --- CreateGroupContent ---
interface CreateGroupContentRef {
  create: () => Promise<Chat | null>;
  isValid: () => boolean;
}

interface CreateGroupContentProps {
  onClose: () => void;
  onCreated: (chat: Chat | null) => void;
  onValidityChange?: (valid: boolean) => void;
}

const CreateGroupContent = forwardRef<CreateGroupContentRef, CreateGroupContentProps>(({ onCreated, onValidityChange }, ref) => {
  const { t } = useLanguage();
  const { requireVerified } = useRestrictedAction();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, { id: string; username: string; nickname?: string; profileImage?: string }>>({});
  const [showSelectMembers, setShowSelectMembers] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const removeSelected = (userId: string) => {
    setSelected((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!requireVerified('manageGroup')) return;
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await apiService.uploadGroupAvatar(formData);
      setAvatarUrl(result.url);
    } catch (error) {
      console.error('Failed to upload avatar:', error);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCreate = async (): Promise<Chat | null> => {
    if (!name.trim() || Object.keys(selected).length < 2) return null;

    try {
      const participantIds = Object.keys(selected);
      const chat = await dataService.createConversation(participantIds, 'group', name.trim(), {
        description: description.trim() || undefined,
        avatarUrl: avatarUrl || undefined
      });
      onCreated(chat);
      return chat;
    } catch {
      onCreated(null);
      return null;
    }
  };

  useEffect(() => {
    onValidityChange?.(!!name.trim() && Object.keys(selected).length >= 2);
  }, [name, selected, onValidityChange]);

  useImperativeHandle(ref, () => ({
    create: handleCreate,
    isValid: () => !!name.trim() && Object.keys(selected).length >= 2,
  }));

  const memberCount = Object.keys(selected).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center py-6">
        <div className="relative group">
          <div className="absolute -inset-2 bg-gradient-to-r from-brown-400 via-brown-500 to-brown-600 rounded-full opacity-30 group-hover:opacity-50 blur-md transition-opacity duration-300" />
          <button onClick={() => fileInputRef.current?.click()} disabled={uploadingAvatar} className="relative w-28 h-28 rounded-full bg-gradient-to-br from-brown-100 to-brown-200 dark:from-brown-700 dark:to-brown-800 border-4 border-white dark:border-brown-600 shadow-xl overflow-hidden flex items-center justify-center transition-transform duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed">
            {uploadingAvatar ? <div className="w-8 h-8 border-3 border-brown-300 border-t-brown-600 rounded-full animate-spin" /> : avatarUrl ? <img src={avatarUrl} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="Group" className="w-full h-full object-cover" /> : <div className="flex flex-col items-center text-brown-500 dark:text-brown-400"><Icon name="camera" className="h-8 w-8 mb-1" /><span className="text-xs font-medium">{t('messages.addPhoto')}</span></div>}
            {!uploadingAvatar && <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200"><Icon name="camera" className="h-6 w-6 text-white" /></div>}
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
        </div>
        <p className="mt-3 text-xs text-brown-500 dark:text-white/50">{t('messages.tapToAddPhoto') || 'Tap to add a group photo'}</p>
      </div>

      <div className="rounded-2xl overflow-hidden border border-white/20 dark:border-white/10 bg-white/50 dark:bg-white/5 backdrop-blur-sm">
        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-brown-700 dark:text-white/70 flex items-center gap-2"><Icon name="users" className="h-4 w-4" />{t('messages.groupNameLabel')}<span className="text-red-500">*</span></label>
            <input className="w-full px-4 py-3 bg-white/70 dark:bg-white/10 border border-white/30 dark:border-white/10 rounded-xl text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-brown-500/50 focus:border-brown-500 transition-all disabled:opacity-50" placeholder={t('messages.groupNamePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-brown-700 dark:text-white/70 flex items-center gap-2"><Icon name="file-text" className="h-4 w-4" />{t('messages.descriptionLabel')}<span className="text-brown-400 dark:text-white/40 text-xs font-normal">({t('common.optional') || 'optional'})</span></label>
            <textarea className="w-full px-4 py-3 bg-white/70 dark:bg-white/10 border border-white/30 dark:border-white/10 rounded-xl text-brown-900 dark:text-white placeholder-brown-400 dark:placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-brown-500/50 focus:border-brown-500 transition-all min-h-[80px] resize-none" placeholder={t('messages.descriptionPlaceholder')} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-white/20 dark:border-white/10 bg-white/50 dark:bg-white/5 backdrop-blur-sm">
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brown-100 dark:bg-brown-700 flex items-center justify-center"><Icon name="users" className="h-5 w-5 text-brown-600 dark:text-brown-300" /></div>
              <div><h4 className="font-semibold text-brown-900 dark:text-white">{t('messages.members')}</h4><p className="text-xs text-brown-500 dark:text-white/50">{memberCount === 0 ? t('messages.noMembersSelected') : `${memberCount} ${t('messages.members').toLowerCase()}`}</p></div>
            </div>
            <button onClick={() => setShowSelectMembers(true)} className="px-4 py-2 bg-gradient-to-r from-brown-500 to-brown-600 text-white rounded-xl font-medium text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-2"><Icon name="user-plus" className="h-4 w-4" />{t('messages.addMembers')}</button>
          </div>
          {memberCount > 0 ? (
            <div className="flex flex-wrap gap-2">
              {Object.values(selected).map((m) => (
                <div key={m.id} className="flex items-center gap-2 px-3 py-2 bg-brown-100 dark:bg-white/10 rounded-full group hover:bg-brown-200 dark:hover:bg-white/20 transition-colors">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-brown-400 to-brown-600 text-white text-xs flex items-center justify-center overflow-hidden">{m.profileImage ? <img src={m.profileImage} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="" className="w-full h-full object-cover" /> : (m.nickname || m.username)[0]?.toUpperCase()}</div>
                  <span className="text-sm text-brown-800 dark:text-white font-medium">{m.nickname || m.username}</span>
                  <button onClick={() => removeSelected(m.id)} className="w-5 h-5 rounded-full bg-brown-300 dark:bg-white/20 text-brown-600 dark:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white transition-all"><Icon name="x" className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 border-2 border-dashed border-brown-200 dark:border-white/10 rounded-xl">
              <Icon name="users" className="h-10 w-10 mx-auto text-brown-300 dark:text-white/20 mb-2" />
              <p className="text-sm text-brown-500 dark:text-white/50">{t('messages.addMembersHint')}</p>
              <p className="text-xs text-brown-400 dark:text-white/30 mt-1">{t('messages.minMembersRequired') || 'At least 2 members required'}</p>
            </div>
          )}
        </div>
      </div>

      {showSelectMembers && <SelectMembersModal initialSelected={selected} onClose={() => setShowSelectMembers(false)} onDone={(sel) => { setSelected(sel); setShowSelectMembers(false); }} />}
    </div>
  );
});

// --- CreateGroupModal ---
interface CreateGroupModalProps {
  title: string;
  onClose: () => void;
  onCreated: (chat: Chat | null) => void;
}

const CreateGroupModal: React.FC<CreateGroupModalProps> = ({ title, onClose, onCreated }) => {
  const [canCreate, setCanCreate] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const innerRef = useRef<CreateGroupContentRef>(null);
  const { t } = useLanguage();

  const handleCreate = async () => {
    if (!innerRef.current || isCreating) return;
    setIsCreating(true);
    try {
      const created = await innerRef.current.create();
      onCreated(created);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={title}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        <CreateGroupContent ref={innerRef} onClose={onClose} onCreated={(chat) => onCreated(chat)} onValidityChange={setCanCreate} />
        
        <div className="pt-6 sm:pt-4 border-t border-brown-100 dark:border-white/5 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button 
            onClick={handleCreate} 
            disabled={!canCreate || isCreating} 
            className="flex-1 py-3 bg-brown-600 hover:bg-brown-700 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-95"
          >
            {isCreating ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>{t('common.creating') || 'Creating...'}</span>
              </>
            ) : (
              <>
                <Icon name="check" className="h-4 w-4" />
                <span>{t('common.create')}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default CreateGroupModal;
