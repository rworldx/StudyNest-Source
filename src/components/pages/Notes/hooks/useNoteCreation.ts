import { useState, useCallback, useMemo } from 'react';

import { apiService } from '../../../../services/api';
import { dataService } from '../../../../services/dataService';
import { ExtendedNote, CreateNoteState } from '../types';

interface UseNoteCreationParams {
  user: { id?: string; nickname?: string; username?: string; avatar?: string } | null;
  prepend: (item: ExtendedNote) => void;
  updateItem: (predicate: (n: ExtendedNote) => boolean, updater: (prev: ExtendedNote) => ExtendedNote) => void;
  trackAction: (action: string) => void;
  checkRestriction: (action: string) => boolean;
  t: (key: string) => string;
}

export function useNoteCreation({ user, prepend, updateItem, trackAction, checkRestriction, t }: UseNoteCreationParams) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showPartnerPicker, setShowPartnerPicker] = useState(false);
  const [newNote, setNewNote] = useState<CreateNoteState>({
    content: '',
    mediaUrl: '',
    mediaType: '',
    mediaUrls: [],
    mediaTypes: [],
    visibility: 'public',
    specificUsers: []
  });

  const visibilityOptions = useMemo(() => [
    { value: 'public' as const, label: t('notes.publicVisibility'), icon: 'globe', description: t('notes.publicDesc') || 'Everyone can see' },
    { value: 'partners' as const, label: t('notes.partnersVisibility'), icon: 'users', description: t('notes.partnersDesc') || 'Only your study partners' },
    { value: 'specific' as const, label: t('notes.specificVisibility'), icon: 'user-check', description: t('notes.specificDesc') || 'Choose specific people' },
    { value: 'only_me' as const, label: t('notes.onlyMeVisibility') || 'Only Me', icon: 'lock', description: t('notes.onlyMeDesc') || 'Only you can see this' },
  ], [t]);

  const handleFileUpload = useCallback(async (file: File) => {
    try {
      console.log('Uploading file:', file.name, file.type, `${(file.size / (1024 * 1024)).toFixed(2)}MB`);
      const form = new FormData();
      form.append('file', file);
      const result = await apiService.uploadNoteAttachment(form);
      console.log('Upload successful:', result);
      return result.url;
    } catch (error: unknown) {
      console.error('Failed to upload file:', error);
      const errorMsg = (error as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || (error as Error).message || 'Unknown error';
      alert(`Upload failed: ${errorMsg}`);
      return null;
    }
  }, []);

  const handleCreateNote = useCallback(async (existingTempNote?: ExtendedNote) => {
    if (!user?.id) return;

    let tempNote: ExtendedNote;
    let finalContent: string;
    let tempId: string;

    if (existingTempNote) {
      tempNote = { ...existingTempNote, status: 'posting' };
      finalContent = tempNote.content;
      tempId = tempNote.id;
      updateItem(n => n.id === tempId, () => tempNote);
    } else {
      if (!newNote.content.trim() && !newNote.mediaUrl && newNote.mediaUrls.length === 0) return;
      if (!checkRestriction('createNote')) return;

      finalContent = newNote.content.trim();
      const cgId = `cg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      tempId = `temp_${cgId}`;

      tempNote = {
        id: tempId,
        clientGeneratedId: cgId,
        userId: user.id,
        userName: user.nickname || user.username || '',
        userAvatar: user.avatar || '',
        content: finalContent,
        mediaUrl: newNote.mediaUrls.length > 0 ? newNote.mediaUrls[0] : (newNote.mediaUrl || ''),
        mediaType: (newNote.mediaTypes.length > 0 ? newNote.mediaTypes[0] : (newNote.mediaType || undefined)) as 'photo' | 'video' | 'document' | undefined,
        mediaUrls: newNote.mediaUrls.length > 0 ? newNote.mediaUrls : undefined,
        mediaTypes: newNote.mediaTypes.length > 0 ? newNote.mediaTypes : undefined,
        visibility: newNote.visibility,
        timestamp: new Date().toISOString(),
        likes: 0,
        comments: [],
        shares: 0,
        isLiked: false,
        viewCount: 0,
        username: user.username || '',
        author: user.username || '',
        status: 'posting',
      } as unknown as ExtendedNote;

      prepend(tempNote);
      setShowCreateForm(false);
      setNewNote({ content: '', mediaUrl: '', mediaType: '', mediaUrls: [], mediaTypes: [], visibility: 'public', specificUsers: [] });
    }

    try {
      const noteData = {
        userId: user.id,
        userName: user.nickname || user.username || '',
        userAvatar: user.avatar || '',
        content: finalContent,
        mediaUrl: tempNote.mediaUrls && tempNote.mediaUrls.length > 0 ? tempNote.mediaUrls[0] : (tempNote.mediaUrl || ''),
        mediaType: (tempNote.mediaTypes && tempNote.mediaTypes.length > 0 ? tempNote.mediaTypes[0] : (tempNote.mediaType || undefined)) as 'photo' | 'video' | 'document' | undefined,
        mediaUrls: tempNote.mediaUrls,
        mediaTypes: tempNote.mediaTypes,
        visibility: tempNote.visibility,
        specificUsers: tempNote.specificUsers || [],
        isViewed: false,
        clientGeneratedId: tempNote.clientGeneratedId
      };

      const createdNote = await dataService.createNote(noteData);
      trackAction('create_note');

      if (createdNote) {
        updateItem(
          (n) => n.id === tempId || n.clientGeneratedId === tempNote.clientGeneratedId,
          () => ({
            ...tempNote,
            ...createdNote,
            status: 'posted',
            likes: 0,
            comments: [],
            shares: 0,
            isLiked: false,
            viewCount: 0,
            username: user.username || '',
          } as ExtendedNote)
        );
      } else {
        updateItem(n => n.id === tempId, prev => ({ ...prev, status: 'failed' }));
      }
    } catch (error) {
      console.error('Failed to create note:', error);
      updateItem(n => n.id === tempId, prev => ({ ...prev, status: 'failed' }));
    }
  }, [newNote, user, prepend, updateItem, trackAction, checkRestriction]);

  const handleRetryNote = useCallback((note: ExtendedNote) => {
    handleCreateNote(note);
  }, [handleCreateNote]);

  return {
    showCreateForm, setShowCreateForm,
    showPartnerPicker, setShowPartnerPicker,
    newNote, setNewNote,
    visibilityOptions,
    handleCreateNote, handleRetryNote, handleFileUpload,
  };
}
