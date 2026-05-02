import React, { useState, useMemo } from 'react';
import Icon from '../ui/Icon';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiService } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { dataService } from '../../services/dataService';
import { usePartners } from '../../hooks/usePartners';
import { usePartnerSync } from '../../hooks/usePartnerSync';
import PartnerPickerModal from './PartnerPickerModal';
import { ModalShell } from './ModalShell';

interface UniversalShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemType: 'note' | 'session';
  itemData: {
    id: string;
    title: string;
    contentSnippet?: string;
  };
}

const UniversalShareModal: React.FC<UniversalShareModalProps> = ({ isOpen, onClose, itemType, itemData }) => {
  const { t, isRTL } = useLanguage();
  const { showToast } = useToast();
  
  const { partners = [], isLoading: loadingPartners } = usePartners();
  const { refreshPartnerState } = usePartnerSync();
  
  const [showPartnerPicker, setShowPartnerPicker] = useState(false);
  const [sendingTo, setSendingTo] = useState<string[]>([]);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied'>('idle');

  const shareUrl = `${window.location.origin}/${itemType === 'note' ? 'notes' : 'sessions'}/${itemData.id}`;


  const handleBulkSend = async (selectedIds: string[]) => {
    setShowPartnerPicker(false);
    const toSend = selectedIds.filter(id => !sentTo.includes(id));
    if (toSend.length === 0) return;

    for (const partnerId of toSend) {
      await handleSendToPartnerById(partnerId);
    }
    
    // Lite refresh to ensure new conversations/messages are visible
    await refreshPartnerState({ lite: true });
  };

  const handleSendToPartnerById = async (partnerId: string) => {
    if (sendingTo.includes(partnerId) || sentTo.includes(partnerId)) return;

    setSendingTo(prev => [...prev, partnerId]);
    try {
      const conv = await apiService.createConversation([partnerId], 'individual');
      const convId = conv.id || conv._id || '';
      
      await dataService.sendMessage(convId, `Shared a ${itemType}: ${itemData.title}`, 'system', 'invite', {
        kind: itemType,
        entityId: String(itemData.id),
        title: itemData.title,
        url: shareUrl,
        previewSnippet: itemData.contentSnippet || ''
      });
      
      setSentTo(prev => [...prev, partnerId]);
    } catch (error) {
      console.error('Failed to share with partner:', error);
      showToast({ message: t('share.fail') || 'Failed to send share message', type: 'error' });
    } finally {
      setSendingTo(prev => prev.filter(id => id !== partnerId));
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus('copied');
      setTimeout(() => setShareStatus('idle'), 2000);
      showToast({ message: t('share.linkCopied') || 'Link copied to clipboard!', type: 'success' });
    } catch {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = shareUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setShareStatus('copied');
      setTimeout(() => setShareStatus('idle'), 2000);
    }
  };

  const handleWebShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: itemData.title,
          text: `Check out this ${itemType} on StudyNest:`,
          url: shareUrl,
        });
      } catch (err: unknown) {
        if ((err as { name?: string }).name !== 'AbortError') {
          handleCopyLink();
        }
      }
    } else {
      handleCopyLink();
    }
  };

  const partnersToShare = useMemo(() => (partners || []).map(u => ({
    id: u._id || u.id || '',
    username: u.username || 'User',
    nickname: u.nickname || u.username || 'User',
    avatar: u.profileImage || u.avatar || ''
  })), [partners]);

  const recentPartners = useMemo(() => {
    return partnersToShare.slice(0, 5);
  }, [partnersToShare]);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('share.title') || 'Share'}
    >
      <div className={`${isRTL ? 'text-right' : 'text-left'} space-y-6`}>
        {/* Quick Actions */}
        <div className="grid grid-cols-3 gap-3">
          <button 
            onClick={handleCopyLink}
            className="flex flex-col items-center justify-center p-4 rounded-2xl bg-brown-50 dark:bg-brown-900/30 border border-brown-100 dark:border-brown-800 hover:scale-[1.02] active:scale-[0.98] transition-all group"
          >
            <div className="w-12 h-12 rounded-full bg-brown-100 dark:bg-brown-800 flex items-center justify-center mb-2 group-hover:bg-brown-200 dark:group-hover:bg-brown-700 transition-colors">
              <Icon name={shareStatus === 'copied' ? 'check' : 'link'} className={`h-6 w-6 ${shareStatus === 'copied' ? 'text-green-500' : 'text-brown-600 dark:text-brown-300'}`} />
            </div>
            <span className="text-sm font-semibold text-brown-700 dark:text-brown-200 whitespace-nowrap">
              {shareStatus === 'copied' ? (t('share.copied') || 'Copied!') : (t('share.copyLink') || 'Copy Link')}
            </span>
          </button>

          <button 
            onClick={() => {
              const text = encodeURIComponent(`Check out this ${itemType} on StudyNest: ${itemData.title}\n${shareUrl}`);
              window.open(`https://wa.me/?text=${text}`, '_blank');
            }}
            className="flex flex-col items-center justify-center p-4 rounded-2xl bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-800/30 hover:scale-[1.02] active:scale-[0.98] transition-all group"
          >
            <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-800/30 flex items-center justify-center mb-2 group-hover:bg-green-200 dark:group-hover:bg-green-700 transition-colors">
              <Icon name="whatsapp" className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <span className="text-sm font-semibold text-green-700 dark:text-green-300">
              WhatsApp
            </span>
          </button>

          <button 
            onClick={handleWebShare}
            className="flex flex-col items-center justify-center p-4 rounded-2xl bg-brown-50 dark:bg-brown-900/30 border border-brown-100 dark:border-brown-800 hover:scale-[1.02] active:scale-[0.98] transition-all group"
          >
            <div className="w-12 h-12 rounded-full bg-brown-100 dark:bg-brown-800 flex items-center justify-center mb-2 group-hover:bg-brown-200 dark:group-hover:bg-brown-700 transition-colors">
              <Icon name="share" className="h-6 w-6 text-brown-600 dark:text-brown-300" />
            </div>
            <span className="text-sm font-semibold text-brown-700 dark:text-brown-200">
              {t('share.otherApps') || 'Other Apps'}
            </span>
          </button>
        </div>

        {/* Partner Search */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-brown-500 dark:text-brown-400 uppercase tracking-wider">
              {t('share.withPartners') || 'Share with Partners'}
            </h3>
            <button 
              onClick={() => setShowPartnerPicker(true)}
              className="text-xs font-bold text-brown-600 dark:text-brown-400 hover:underline flex items-center gap-1"
            >
              <Icon name="plus" className="h-3 w-3" />
              {t('common.choose') || 'Choose'}
            </button>
          </div>

          <div className="space-y-2 min-h-[60px]">
            {loadingPartners ? (
              <div className="flex flex-col items-center justify-center py-4 space-y-2 opacity-50">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-brown-500/30 border-t-brown-500" />
              </div>
            ) : recentPartners.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-4 text-center opacity-40">
                <p className="text-xs">{t('share.noPartners') || 'No partners found'}</p>
              </div>
            ) : (
              recentPartners.map(partner => (
                <div key={partner.id} className="flex items-center justify-between p-2 rounded-2xl hover:bg-brown-50 dark:hover:bg-white/5 transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-brown overflow-hidden flex-shrink-0">
                      {partner.avatar ? (
                        <img src={partner.avatar} alt={partner.nickname} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold">
                          {(partner.nickname || partner.username || 'U')[0].toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-xs truncate dark:text-white">
                        {partner.nickname || partner.username}
                      </span>
                    </div>
                  </div>

                  <button 
                    onClick={() => handleSendToPartnerById(partner.id)}
                    disabled={sendingTo.includes(partner.id) || sentTo.includes(partner.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      sentTo.includes(partner.id)
                        ? 'bg-green-500/10 text-green-500'
                        : 'bg-brown-600 hover:bg-brown-700 text-white shadow-lg shadow-brown-600/20 active:scale-95'
                    } disabled:opacity-50`}
                  >
                    {sendingTo.includes(partner.id) ? (
                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : sentTo.includes(partner.id) ? (
                      <Icon name="check" className="h-3 w-3" />
                    ) : (
                      t('common.send') || 'Send'
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer Info */}
        <div className="pt-2">
          <p className="text-[10px] text-brown-400 font-medium text-center leading-relaxed">
            {t('share.footerHint') || 'Shared items will appear as interactive cards in your direct messages.'}
          </p>
        </div>
      </div>

      {showPartnerPicker && (
        <PartnerPickerModal
          initialSelected={sentTo}
          onClose={() => setShowPartnerPicker(false)}
          onDone={handleBulkSend}
        />
      )}
    </ModalShell>
  );
};

export default UniversalShareModal;
