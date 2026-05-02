import React, { useState } from 'react';
import Icon, { type IconName } from '../../../ui/Icon';
import { AutoGrowTextarea } from '../../../ui/AutoGrowTextarea';
import FileUploadZone from '../../../common/FileUploadZone';
import { ModalShell } from '../../../common/ModalShell';
import { CreateNoteState, VisibilityOption } from '../types';

const MAX_MEDIA = 4;

const getFileIcon = (type: string, url: string): string => {
  if (type === 'photo' || type === 'image') return 'image';
  if (type === 'video') return 'video';
  const ext = String(url ?? '').split('.').pop()?.toLowerCase();
  if (['zip', 'rar', '7z'].includes(ext || '')) return 'archive';
  return 'file-text';
};

const getFileName = (url: string): string => {
  const ext = String(url ?? '').split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'PDF';
  if (['doc', 'docx'].includes(ext || '')) return 'Word';
  if (['xls', 'xlsx'].includes(ext || '')) return 'Excel';
  if (['ppt', 'pptx'].includes(ext || '')) return 'PowerPoint';
  if (['zip', 'rar', '7z'].includes(ext || '')) return 'ZIP';
  return ext?.toUpperCase() || 'File';
};

const CreateNoteModal: React.FC<{
  note: CreateNoteState;
  setNote: React.Dispatch<React.SetStateAction<CreateNoteState>>;
  visibilityOptions: VisibilityOption[];
  onSave: () => void;
  onClose: () => void;
  onFileUpload: (file: File) => Promise<string | null>;
  onOpenPartnerPicker: () => void;
  t: (key: string) => string;
  isLimited: boolean;
}> = ({ note, setNote, visibilityOptions, onSave, onClose, onFileUpload, onOpenPartnerPicker, t, isLimited }) => {
  const [uploading, setUploading] = useState(false);

  const handleMediaUpload = async (files: FileList) => {
    const file = files[0];
    if ((note.mediaUrls?.length || 0) >= MAX_MEDIA) {
      alert(`You can only upload up to ${MAX_MEDIA} media items per note.`);
      return;
    }
    setUploading(true);
    try {
      const url = await onFileUpload(file);
      if (url) {
        const mediaType = (file.type.startsWith('image/') ? 'photo' : file.type.startsWith('video/') ? 'video' : 'document') as 'photo' | 'video' | 'document';
        const newMediaUrls = [...(note.mediaUrls || []), url];
        const newMediaTypes = [...(note.mediaTypes || []), mediaType];
        setNote(prev => ({
          ...prev,
          mediaUrls: newMediaUrls,
          mediaTypes: newMediaTypes,
          mediaUrl: newMediaUrls[0],
          mediaType: newMediaTypes[0] as 'photo' | 'video' | 'document' | ''
        }));
      } else {
        alert('Upload failed - no URL returned');
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert(`Upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setUploading(false);
    }
  };

  const removeMedia = (index: number) => {
    const newMediaUrls = note.mediaUrls?.filter((_, i) => i !== index) || [];
    const newMediaTypes = note.mediaTypes?.filter((_, i) => i !== index) || [];
    setNote({
      ...note,
      mediaUrls: newMediaUrls,
      mediaTypes: newMediaTypes,
      mediaUrl: newMediaUrls[0] || '',
      mediaType: (newMediaTypes[0] || '') as 'photo' | 'video' | 'document' | ''
    });
  };

  const canAddMore = (note.mediaUrls?.length || 0) < MAX_MEDIA;
  const hasContent = note.content.trim() || (note.mediaUrls?.length || 0) > 0;
  const specificValid = note.visibility !== 'specific' || ((note.specificUsers?.length || 0) > 0);

  return (
    <ModalShell
      isOpen={true}
      onClose={onClose}
      title={t('notes.addNewNote')}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            Content
          </label>
          <div className="relative">
            {isLimited && (
              <p className="text-[10px] text-orange-600 dark:text-orange-400 mb-1 px-1 font-medium animate-pulse">
                {t('banner.verifyRestricted') || 'Account Limited — Verify email to write notes'}
              </p>
            )}
            <AutoGrowTextarea
              value={note.content}
              onValueChange={(val) => { if (!isLimited) setNote({ ...note, content: val }); }}
              placeholder={isLimited ? (t('restriction.verifyToType') || 'Verify your email first') : (t('notes.writeContent') || 'Write your note content here...')}
              maxRows={10}
              maxLines={20}
              className="w-full glass-input rounded-lg outline-none focus:outline-none ring-0 focus:ring-0 focus:ring-transparent px-3 py-2 text-brown-900 dark:text-white caret-brown-900 dark:caret-white resize-none"
              readOnly={isLimited}
              dir="auto"
            />
          </div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2 mt-4">
            {t('notes.addMedia')} ({note.mediaUrls.length}/{MAX_MEDIA})
          </label>

          {(note.mediaUrls?.length || 0) > 0 && (
            <div className="grid grid-cols-2 gap-2 mb-3">
              {note.mediaUrls?.map((url: string, index: number) => {
                const type = note.mediaTypes?.[index] || '';
                const isMedia = type === 'photo' || type === 'image' || type === 'video';

                return (
                  <div key={index} className="relative group">
                    <div className={`rounded-lg overflow-hidden bg-brown-100 dark:bg-brown-800 ${isMedia ? 'aspect-video' : 'aspect-video flex items-center justify-center'}`}>
                      {type === 'photo' || type === 'image' ? (
                        <img src={url} alt={`Media ${index + 1}`} className="w-full h-full object-cover" />
                      ) : type === 'video' ? (
                        <video src={url} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-3">
                          <div className="w-12 h-12 rounded-lg bg-brown-200 dark:bg-brown-700 flex items-center justify-center mb-2">
                            <Icon name={getFileIcon(type, url) as IconName} className="h-6 w-6 text-brown-700 dark:text-brown-300" />
                          </div>
                          <p className="text-xs font-medium text-brown-700 dark:text-brown-300 text-center">
                            {getFileName(url)}
                          </p>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => removeMedia(index)}
                      className="absolute top-1 right-1 w-6 h-6 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Remove"
                    >
                      <Icon name="x" className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {canAddMore && (
            <FileUploadZone
              accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              maxSize={100}
              onUpload={handleMediaUpload}
            />
          )}

          {uploading && (
            <p className="text-xs mt-2 text-brown-500 dark:text-brown-400">Uploading...</p>
          )}

          {(note.mediaUrls?.length || 0) >= MAX_MEDIA && (
            <p className="text-xs mt-2 text-brown-600 dark:text-brown-400">
              Maximum of {MAX_MEDIA} media items reached
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-brown-900 dark:text-brown-200 mb-2">
            {t('notes.visibility')}
          </label>
          <div className="space-y-2">
            {visibilityOptions.map((option) => (
              <label key={option.value} className="flex items-center p-3 ring-1 ring-white/15 dark:ring-brown-700/40 bg-white/25 dark:bg-brown-800/25 backdrop-blur-xl rounded-xl hover:opacity-95 cursor-pointer">
                <input
                  type="radio"
                  name="visibility"
                  value={option.value}
                  checked={note.visibility === option.value}
                  onChange={(e) => setNote({ ...note, visibility: e.target.value as 'public' | 'partners' | 'only_me' | 'specific', ...(e.target.value !== 'specific' ? { specificUsers: [] } : {}) })}
                  className="mr-3"
                />
                <Icon name={option.icon as IconName} className="h-5 w-5 text-brown-700 dark:text-brown-300 mr-3" />
                <div>
                  <p className="font-medium text-brown-900 dark:text-white">{option.label}</p>
                  <p className="text-sm text-brown-700 dark:text-brown-300">{option.description}</p>
                </div>
              </label>
            ))}
          </div>

          {note.visibility === 'specific' && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onOpenPartnerPicker}
                className="w-full flex items-center justify-between p-3 rounded-xl ring-1 ring-brown-300/30 dark:ring-white/10 bg-white/30 dark:bg-white/5 hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Icon name="user-plus" className="h-5 w-5 text-brown-600 dark:text-brown-300" />
                  <span className="text-brown-800 dark:text-white text-sm font-medium">
                    {(note.specificUsers?.length || 0)
                      ? `${note.specificUsers!.length} ${t('notes.peopleSelected') || 'people selected'}`
                      : (t('notes.selectSpecificPeople') || 'Select people')
                    }
                  </span>
                </div>
                <Icon name="chevron-right" className="h-4 w-4 text-brown-400 dark:text-white/40" />
              </button>
            </div>
          )}
        </div>

        <div className="pt-4 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border-2 border-brown-100 dark:border-brown-800 text-brown-600 dark:text-brown-400 font-bold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all active:scale-95"
          >
            {t('common.cancel') || 'Cancel'}
          </button>
          <button
            onClick={onSave}
            disabled={!hasContent || uploading || !specificValid}
            className="flex-1 py-3 bg-gradient-to-r from-brown-500 to-brown-600 text-white rounded-2xl font-bold shadow-lg shadow-brown-500/25 hover:shadow-brown-500/40 transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none"
          >
            {t('notes.addNote')}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default CreateNoteModal;
