import React, { useState, useRef } from 'react';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { dataService } from '../../../../services/dataService';
import { apiService } from '../../../../services/api';
import Icon from '../../../ui/Icon';
import { ModalShell } from '../../../common/ModalShell';

interface EditGroupModalProps {
  conversationId: string;
  initial: {
    name?: string;
    description?: string;
    avatarUrl?: string;
  };
  onClose: () => void;
  onUpdated: () => void;
}

const EditGroupModal: React.FC<EditGroupModalProps> = ({ conversationId, initial, onClose, onUpdated }) => {
  const { t } = useLanguage();
  const [name, setName] = useState(initial.name || '');
  const [description, setDescription] = useState(initial.description || '');
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await dataService.updateGroupInfo(conversationId, { 
        name: name.trim(), 
        description: description.trim(), 
        avatarUrl: avatarUrl.trim() || undefined 
      });
      onUpdated();
    } catch (error) {
      console.error('Failed to update group info:', error);
      alert(t('common.error') || 'Failed to update group information');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (evt: React.ChangeEvent<HTMLInputElement>) => {
    const file = evt.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert(t('common.errorInvalidFile') || 'Please select an image file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert(t('common.errorFileSize') || 'Image size must be less than 5MB');
      return;
    }
    
    try {
      setUploading(true);
      const form = new FormData();
      form.append('file', file);
      const { url } = await apiService.uploadGroupAvatar(form);
      setAvatarUrl(url);
    } catch (e) {
      console.error('Upload failed:', e);
      alert(t('common.errorUpload') || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={t('messages.editGroup') || 'Edit Group'}
      maxWidth="max-w-xl"
    >
      <div className="space-y-6">
        {/* Avatar Section */}
        <div className="flex flex-col items-center">
          <div className="relative group w-40 h-40 rounded-[2.5rem] overflow-hidden border-4 border-white/50 dark:border-white/10 shadow-2xl bg-brown-50 dark:bg-brown-800/50">
            {avatarUrl ? (
              <img 
                src={avatarUrl} 
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} 
                alt="group avatar" 
                className="w-full h-full object-cover" 
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Icon name="camera" className="h-10 w-10 text-brown-300" />
              </div>
            )}
            
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                <div className="w-8 h-8 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
              </div>
            )}
            
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold text-sm backdrop-blur-[2px]"
            >
              <Icon name="camera" className="h-6 w-6 mb-1" />
            </button>
          </div>
          
          <div className="flex gap-2 mt-4">
            <button 
              onClick={() => fileInputRef.current?.click()} 
              className="px-4 py-2 bg-brown-600 text-white rounded-xl text-xs font-bold hover:bg-brown-700 transition-all active:scale-95"
              disabled={uploading}
            >
              {uploading ? t('common.uploading') : t('common.changePhoto')}
            </button>
            {avatarUrl && (
              <button 
                onClick={() => setAvatarUrl('')} 
                className="px-4 py-2 bg-red-500/10 text-red-600 rounded-xl text-xs font-bold hover:bg-red-500 hover:text-white transition-all active:scale-95"
                disabled={uploading}
              >
                {t('common.remove')}
              </button>
            )}
          </div>
          <input 
            ref={fileInputRef} 
            type="file" 
            accept="image/*" 
            className="hidden" 
            onChange={handleImageUpload} 
          />
        </div>

        {/* Inputs Section */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-brown-900 dark:text-brown-200 mb-2 px-1">
              {t('messages.groupName') || 'Group Name'}
            </label>
            <input 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              className="w-full glass-input rounded-2xl focus:ring-2 focus:ring-brown-500 px-5 py-3.5 text-brown-900 dark:text-white font-medium" 
              placeholder={t('messages.groupName')} 
            />
          </div>
          
          <div>
            <label className="block text-sm font-bold text-brown-900 dark:text-brown-200 mb-2 px-1">
              {t('messages.groupDescription') || 'Description'}
            </label>
            <textarea 
              value={description} 
              onChange={(e) => setDescription(e.target.value)} 
              className="w-full glass-input rounded-2xl focus:ring-2 focus:ring-brown-500 px-5 py-3.5 text-brown-900 dark:text-white font-medium" 
              rows={3} 
              placeholder={t('messages.groupDescription')} 
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-4">
          <button 
            onClick={onClose}
            className="flex-1 py-4 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-700 dark:text-brown-300 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button 
            onClick={handleSave} 
            disabled={!name.trim() || saving} 
            className="flex-[1.5] py-4 rounded-2xl bg-gradient-to-r from-brown-600 to-brown-700 text-white font-black text-lg shadow-xl shadow-brown-600/25 hover:shadow-brown-600/40 active:scale-95 disabled:opacity-50 disabled:translate-y-0"
          >
            {saving ? (
              <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div>
            ) : (
              t('common.save')
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default EditGroupModal;
