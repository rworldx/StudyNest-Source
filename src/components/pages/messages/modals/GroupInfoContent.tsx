import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import { dataService } from '../../../../services/dataService';
import Icon from '../../../ui/Icon';
import { Chat } from '../../../../types';
import { ConversationDetails } from '../../../../types/message';
import { normalizeId } from '../utils/messageUtils';
import EditGroupModal from './EditGroupModal';
import AddMembersModal from './AddMembersModal';

interface GroupInfoContentProps {
  chat: Chat;
  currentUserId?: string;
  onClose: () => void;
  onLeftOrDeleted?: () => void;
}

const GroupInfoContent: React.FC<GroupInfoContentProps> = ({ chat, currentUserId, onClose, onLeftOrDeleted }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { requireVerified } = useRestrictedAction();
  const [conversation, setConversation] = React.useState<ConversationDetails | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [showAddMembers, setShowAddMembers] = React.useState(false);
  const [showEditGroup, setShowEditGroup] = React.useState(false);

  const isAdmin = React.useMemo(() => {
    const admins = (conversation?.admins || chat.admins || []) as string[];
    if (!currentUserId) return false;
    const userIdNorm = normalizeId(currentUserId);
    return admins.some((a) => normalizeId(a) === userIdNorm);
  }, [conversation, chat, currentUserId]);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const full = await dataService.getConversation(chat.id);
        if (mounted) setConversation(full);
      } catch {
        setConversation(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [chat.id]);

  const members = React.useMemo(() => {
    const c = conversation || chat;
    const participants = (c.participants || []);
    const admins = new Set(((conversation?.admins || chat.admins || []) as string[]).map((a) => normalizeId(a)));
    
    return participants.map((p, idx: number) => {
      const pid = normalizeId(p);
      const pObj = (p && typeof p === 'object') ? (p as import('../../../../types/message').GroupMember) : null;
      const display = (pObj?.nickname || pObj?.username || chat.participantNames?.[idx] || 'User') as string;
      return { id: pid, name: display, isAdmin: admins.has(pid) };
    });
  }, [conversation, chat]);

  const handleLeave = async () => {
    if (!requireVerified('manageGroup')) return;
    if (!window.confirm(t('group.leaveConfirm') || 'Leave this group?')) return;
    try {
      await dataService.leaveGroup(chat.id);
      onLeftOrDeleted?.();
    } catch (e) {
      console.error('Failed to leave group:', e);
    }
  };

  const handleDelete = async () => {
    if (!requireVerified('manageGroup') || !isAdmin) return;
    if (!window.confirm(t('common.confirmDelete') || 'Delete group?')) return;
    await dataService.deleteGroup(chat.id);
    onLeftOrDeleted?.();
  };

  const handleKick = async (member: { id: string; name: string }) => {
    if (!isAdmin) return;
    
    // Manual interpolation for t()
    const confirmMsg = (t('group.kickConfirm') || 'Are you sure you want to remove {name} from this group?')
      .replace('{name}', member.name)
      .replace('{{name}}', member.name); // Handle both styles

    if (!window.confirm(confirmMsg)) return;

    try {
      await dataService.removeGroupMember(chat.id, member.id);
      const updated = await dataService.getConversation(chat.id);
      setConversation(updated);
    } catch (e) {
      console.error('Failed to kick member:', e);
    }
  };

  return (
    <div className="w-full">
      {/* Header with exit */}
      <div className="glass-header-sticky p-4 flex items-center justify-between">
        <button onClick={onClose} className="glass-button flex items-center gap-2">
          <Icon name="chevron-left" className="h-4 w-4" />
          {t('common.back') || 'Back'}
        </button>
        <div className="text-brown-900 dark:text-white font-semibold truncate max-w-[150px] sm:max-w-xs">
          {conversation?.name || chat.name}
        </div>
        {isAdmin ? (
          <button onClick={() => { setShowEditGroup(true); }} className="glass-button glass-button-primary rounded-xl flex items-center gap-2">
            <Icon name="pencil" className="h-4 w-4" /> {t('messages.editGroup') || 'Edit'}
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      <div className="glass-content-scrollable p-4 space-y-6">
        {/* Group summary */}
        <div className="glass-section text-center py-6">
          <div className="relative inline-block mb-4">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-brown-100 to-white dark:from-brown-800 dark:to-brown-900 shadow-lg flex items-center justify-center overflow-hidden border border-white/20">
              {(conversation?.avatarUrl || chat.avatarUrl) ? (
                <img src={conversation?.avatarUrl || chat.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <Icon name="users" className="h-10 w-10 text-brown-400" />
              )}
            </div>
          </div>
          <h2 className="text-2xl font-bold text-brown-900 dark:text-white">{conversation?.name || chat.name}</h2>
          <p className="text-brown-600 dark:text-brown-400 mt-2 max-w-sm mx-auto">
            {conversation?.description || chat.description || t('messages.groupNoDesc')}
          </p>
          <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 bg-brown-50 dark:bg-brown-900/40 rounded-full text-sm font-medium text-brown-600 dark:text-brown-300">
            <Icon name="users" className="h-4 w-4" />
            {members.length} {t('group.participants')}
          </div>
        </div>

        {/* Members list */}
        <div className="glass-section">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-brown-900 dark:text-white">{t('group.participants')}</h3>
            {isAdmin && (
              <button 
                onClick={() => setShowAddMembers(true)} 
                className="text-brown-600 dark:text-brown-300 hover:text-brown-900 dark:hover:text-white flex items-center gap-1 text-sm font-semibold transition-colors"
              >
                <Icon name="plus-circle" className="h-4 w-4" />
                {t('messages.addMembers') || 'Add'}
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
            {loading ? (
              <div className="flex flex-col items-center py-10 text-brown-400">
                <Icon name="refresh" className="h-6 w-6 animate-spin mb-2" />
                <span className="text-sm">{t('common.loading')}</span>
              </div>
            ) : (
              members.map((m) => (
                <div key={m.id} className="glass-element p-3 flex items-center justify-between transition-all hover:bg-white/5 group">
                  <div 
                    className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                    onClick={() => { onClose(); navigate(`/profile/${m.id}`); }}
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brown-100 to-white dark:from-brown-800 dark:to-brown-900 flex items-center justify-center text-brown-600 dark:text-brown-300 font-bold border border-white/10">
                      {m.name?.[0]?.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-brown-900 dark:text-white font-semibold truncate group-hover:text-brown-600 dark:group-hover:text-brown-300 transition-colors">
                        {m.name}
                        {m.id === normalizeId(currentUserId) && ` (${t('common.me') || 'You'})`}
                      </div>
                      <div className="text-xs text-brown-500 dark:text-brown-400">
                        {m.isAdmin ? t('group.admin') : t('group.member')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {isAdmin && m.id !== normalizeId(currentUserId) && (
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={async (e) => { 
                            e.stopPropagation();
                            if (!requireVerified('manageGroup')) return; 
                            await dataService.setGroupAdmin(chat.id, m.id, !m.isAdmin); 
                            const updated = await dataService.getConversation(chat.id); 
                            setConversation(updated); 
                          }} 
                          className="p-2 text-brown-600 dark:text-brown-400 hover:bg-brown-100 dark:hover:bg-brown-800 rounded-lg transition-colors"
                          title={m.isAdmin ? t('group.removeAdmin') : t('group.makeAdmin')}
                        >
                          <Icon name={m.isAdmin ? "shield" : "user-plus"} className="h-4 w-4" />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleKick(m); }} 
                          className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title={t('group.kick')}
                        >
                          <Icon name="user-minus" className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 space-y-3">
          <button 
            onClick={handleLeave} 
            className="w-full py-3 px-4 rounded-2xl bg-white/50 dark:bg-white/5 border border-white/20 text-red-600 dark:text-red-400 font-bold hover:bg-white/80 dark:hover:bg-red-900/20 transition-all flex items-center justify-center gap-2"
          >
            <Icon name="external-link" className="h-5 w-5" />
            {t('group.leave')}
          </button>
          {isAdmin && (
            <button 
              onClick={handleDelete} 
              className="w-full py-3 px-4 rounded-2xl text-brown-400 dark:text-white/40 text-sm font-medium hover:text-red-500 transition-colors"
            >
              {t('messages.deleteGroup') || 'Delete group for everyone'}
            </button>
          )}
        </div>
      </div>

    {showAddMembers && (
        <AddMembersModal
          conversationId={chat.id}
          existingMemberIds={members.map(m => m.id)}
          onClose={() => setShowAddMembers(false)}
          onAdded={() => {
            setShowAddMembers(false);
            dataService.getConversation(chat.id).then(setConversation);
          }}
        />
      )}

      {showEditGroup && (
        <EditGroupModal
          conversationId={chat.id}
          initial={{ 
            name: conversation?.name || chat.name, 
            description: conversation?.description, 
            avatarUrl: conversation?.avatarUrl || chat.avatarUrl 
          }}
          onClose={() => setShowEditGroup(false)}
          onUpdated={() => {
            setShowEditGroup(false);
            dataService.getConversation(chat.id).then(setConversation);
          }}
        />
      )}
    </div>
  );
};

export default GroupInfoContent;
