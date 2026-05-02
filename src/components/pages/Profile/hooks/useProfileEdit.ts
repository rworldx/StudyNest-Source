import React, { useEffect, useState, useCallback } from 'react';
import { TimeSlot, User as AppUser } from '../../../../types';
import { EditForm, StudyLevel, StudyStyle } from '../types';
import apiService from '../../../../services/api';

interface UseProfileEditParams {
  user: AppUser | null;
  updateUser: (user: AppUser) => void;
  currentUser: AppUser;
  t: (key: string) => string;
}

const buildEditForm = (u: AppUser | null): EditForm => ({
  username: u?.username || '',
  nickname: u?.nickname || '',
  bio: u?.bio || '',
  location: ((): string => {
    const loc = u?.location;
    if (typeof loc === 'string') return loc;
    if (loc && typeof loc === 'object') {
      const l = loc as { city?: string; country?: string };
      return [l.city || '', l.country || ''].filter(Boolean).join(', ');
    }
    return '';
  })(),
  university: u?.university || '',
  major: u?.major || '',
  phoneNumber: u?.phoneNumber || '',
  country: u?.country || '',
  age: u?.age || '',
  dateOfBirth: undefined,
  department: u?.department || '',
  academicYear: u?.academicYear || '',
  expectedGraduation: ((): string => {
    const raw = u?.expectedGraduation;
    if (!raw) return '';
    const asNumber = Number(raw);
    if (!isNaN(asNumber) && String(raw).length === 4) return String(raw);
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '';
    return String(d.getFullYear());
  })(),
  experiences: u?.experiences || '',
  interests: u?.interests?.join(', ') || '',
  subjects: u?.subjects?.join(', ') || '',
  availableTimes: (u?.availableTimes as TimeSlot[]) || [],
  level: (u?.level as StudyLevel) || 'intermediate',
  studyStyle: (u?.studyStyle as StudyStyle) || 'visual'
});

export function useProfileEdit({ user, updateUser, currentUser, t }: UseProfileEditParams) {
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [originalUser, setOriginalUser] = useState<AppUser | null>(null);
  const [originalEditForm, setOriginalEditForm] = useState<EditForm | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<'checking' | 'available' | 'taken' | ''>('');
  const [usernameError, setUsernameError] = useState<string>('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [editForm, setEditForm] = useState<EditForm>(buildEditForm(user as AppUser));

  // Update form when user data changes (only when not editing to preserve form state)
  useEffect(() => {
    if (user && !isEditing) {
      setEditForm(buildEditForm(user as AppUser));
    }
  }, [user, isEditing]);

  const startEdit = () => {
    setOriginalUser(user as AppUser);
    setOriginalEditForm({ ...editForm });
    setIsEditing(true);
  };

  const handleCancelEdit = async () => {
    try {
      if (originalUser && user && originalUser.avatar !== user.avatar) {
        await apiService.updateProfile({ avatar: originalUser.avatar } as Partial<AppUser>);
      }
    } catch { /* ignore */ }
    if (originalUser) updateUser(originalUser);
    if (originalEditForm) setEditForm(originalEditForm);
    setPhotoPreview(null);
    setIsEditing(false);
  };

  const handleSaveProfile = async () => {
    setFormError(null);
    if (!editForm.nickname || editForm.nickname.trim().length < 2) {
      setFormError(t('common.error'));
      return;
    }
    const subjects = (editForm.subjects as string).split(',').map((s: string) => s.trim()).filter((s: string) => s);
    const interests = (editForm.interests as string).split(',').map((s: string) => s.trim()).filter((s: string) => s);

    let payload: Partial<AppUser> & { location?: { city: string; country: string } } = {};
    try {
      payload = {
        username: editForm.username,
        nickname: editForm.nickname,
        bio: editForm.bio,
        institution: editForm.university,
        university: editForm.university,
        major: editForm.major,
        phoneNumber: editForm.phoneNumber,
        country: editForm.country,
        department: editForm.department,
        academicYear: editForm.academicYear,
        expectedGraduation: editForm.expectedGraduation || undefined,
        experiences: editForm.experiences,
        subjects,
        interests,
        level: editForm.level,
        studyStyle: editForm.studyStyle as 'visual' | 'auditory' | 'kinesthetic' | 'reading',
        availableTimes: editForm.availableTimes,
        ...(editForm.dateOfBirth ? { dateOfBirth: editForm.dateOfBirth } : { age: editForm.age ? Number(editForm.age) : undefined }),
        location: ((): { city: string, country: string } => {
          if (typeof editForm.location === 'string') {
            const [city, parsedCountry] = (editForm.location as string).split(',').map((s: string) => s.trim());
            return { country: (editForm.country || parsedCountry || ''), city: city || '' };
          }
          const loc = (editForm.location || { city: '', country: '' }) as { city?: string; country?: string };
          return { city: loc.city || '', country: editForm.country || loc.country || '' };
        })(),
      };

      // Skip save if nothing changed except avatar (which is already saved by the upload endpoint)
      const current = currentUser || {};
      const normalizeDate = (val: string | number | Date | undefined) => {
        if (!val) return '';
        const d = new Date(val);
        if (isNaN(d.getTime())) return String(val);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
      };
      const changed = [
        ['username', payload.username, current.username],
        ['nickname', payload.nickname, current.nickname],
        ['bio', payload.bio, current.bio],
        ['university', payload.university, current.university],
        ['major', payload.major, current.major],
        ['phoneNumber', payload.phoneNumber, current.phoneNumber],
        ['country', payload.country, (typeof current.location === 'object' && current.location !== null ? (current.location as { country: string }).country : '') || current.country],
        ['department', payload.department, current.department],
        ['academicYear', payload.academicYear, current.academicYear],
        ['expectedGraduation', payload.expectedGraduation, normalizeDate(current.expectedGraduation)],
        ['experiences', payload.experiences, current.experiences],
        ['level', payload.level, current.level],
        ['studyStyle', payload.studyStyle, current.studyStyle],
      ].some(([, a, b]) => {
        return (a ?? '') !== (b ?? '');
      }) ||
        (Array.isArray(payload.subjects) && JSON.stringify(payload.subjects) !== JSON.stringify(current.subjects || [])) ||
        (Array.isArray(payload.interests) && JSON.stringify(payload.interests) !== JSON.stringify(current.interests || [])) ||
        (Array.isArray(payload.availableTimes) && JSON.stringify(payload.availableTimes) !== JSON.stringify(current.availableTimes || [])) ||
        ((payload.location?.city || '') !== (typeof current.location === 'object' && current.location !== null ? (current.location as { city: string }).city : '')) ||
        ((payload.location?.country || '') !== (typeof current.location === 'object' && current.location !== null ? (current.location as { country: string }).country : current.country || ''));

      if (!changed) {
        setIsEditing(false);
        setPhotoPreview(null);
        setSaveSuccess(t('profile.updated') || 'Profile updated successfully');
        setTimeout(() => setSaveSuccess(null), 1200);
        return;
      }

      const updated = await apiService.updateProfile(payload);
      const mergedUser = { ...(updated as AppUser) };
      if (!mergedUser.avatar) {
        mergedUser.avatar = user?.avatar || photoPreview || (updated as AppUser)?.profileImage;
      }
      updateUser(mergedUser);
      setIsEditing(false);
      setPhotoPreview(null);
      setSaveSuccess(t('profile.updated') || 'Profile updated successfully');
      setTimeout(() => setSaveSuccess(null), 1800);

    } catch (e: unknown) {
      // If a 401 happened and token refresh fixed it, retry once
      try {
        const updated = await apiService.updateProfile(payload);
        const mergedUser = { ...(updated as AppUser) };
        if (!mergedUser.avatar) {
          mergedUser.avatar = user?.avatar || photoPreview || (updated as AppUser)?.profileImage;
        }
        updateUser(mergedUser);
        setIsEditing(false);
        setPhotoPreview(null);
        setSaveSuccess(t('profile.updated') || 'Profile updated successfully');
        setTimeout(() => setSaveSuccess(null), 1200);
      } catch (err: unknown) {
        const errorMessage = (err as Error)?.message || (e as Error)?.message || t('common.error');
        setFormError(errorMessage);
      }
    }
  };

  // Username checking logic
  const checkUsernameAvailability = useCallback(async (username: string) => {
    if (username.length < 3) {
      setUsernameStatus('');
      return;
    }
    if (username === user?.username) {
      setUsernameStatus('');
      setUsernameError('');
      return;
    }
    if (!/^[a-zA-Z0-9_.]+$/.test(username)) {
      setUsernameError('Username can only contain letters, numbers, underscores, and periods');
      setUsernameStatus('');
      return;
    }
    setUsernameStatus('checking');
    try {
      const response = await apiService.checkUsername(username);
      if (response.available) {
        setUsernameStatus('available');
        setUsernameError('');
      } else {
        setUsernameStatus('taken');
        setUsernameError('Username is already taken');
      }
    } catch (error: unknown) {
      setUsernameStatus('');
      const err = error as { response?: { data?: { error?: { message?: string } } } };
      const serverMessage = err?.response?.data?.error?.message;
      setUsernameError(serverMessage || 'Unable to verify username availability. Please try again.');
    }
  }, [user?.username]);

  useEffect(() => {
    if (editForm.username && editForm.username !== user?.username) {
      const timeoutId = setTimeout(() => {
        checkUsernameAvailability(editForm.username);
      }, 300);
      return () => clearTimeout(timeoutId);
    } else {
      setUsernameStatus('');
      setUsernameError('');
    }
  }, [editForm.username, user?.username, checkUsernameAvailability]);

  const handleUsernameChange = (value: string) => {
    const cleanValue = value.toLowerCase().replace(/[^a-z0-9_.]/g, '');
    setEditForm((prev: EditForm) => ({ ...prev, username: cleanValue }));
    if (cleanValue.length < 3) {
      setUsernameError('Username must be at least 3 characters long');
    } else {
      setUsernameError('');
    }
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : null;
        if (dataUrl) {
          setPhotoPreview(dataUrl);
          if (user) {
            updateUser({ ...user, avatar: dataUrl } as AppUser);
          } else {
            updateUser({ avatar: dataUrl } as AppUser);
          }
        }
      };
      reader.readAsDataURL(file);

      const form = new FormData();
      form.append('avatar', file);
      const result = await apiService.uploadUserAvatar(form);
      if (result?.url) {
        setPhotoPreview(result.url);
        if (result.user) {
          updateUser(result.user);
        } else if (user) {
          updateUser({ ...user, avatar: result.url, ...(result.publicId ? { profileImagePublicId: result.publicId } : {}) } as AppUser);
        } else {
          updateUser({ avatar: result.url, ...(result.publicId ? { profileImagePublicId: result.publicId } : {}) } as AppUser);
        }
        setSaveSuccess(t('profile.pictureUpdated') || 'Profile picture updated');
        setTimeout(() => setSaveSuccess(null), 1800);
      }
    } catch (e) {
      console.error('Failed to upload avatar', e);
      setFormError(t('common.error') || 'Failed to upload image');
      setTimeout(() => setFormError(null), 2000);
    }
  };

  const handleAddTimeSlot = () => {
    setEditForm((prev: EditForm) => ({
      ...prev,
      availableTimes: [...prev.availableTimes, { day: 'Monday', startTime: '09:00', endTime: '12:00' }]
    }));
  };

  const handleRemoveTimeSlot = (index: number) => {
    setEditForm((prev: EditForm) => ({
      ...prev,
      availableTimes: prev.availableTimes.filter((_slot: TimeSlot, i: number) => i !== index)
    }));
  };

  const handleTimeSlotChange = (index: number, field: keyof TimeSlot, value: string) => {
    setEditForm((prev: EditForm) => ({
      ...prev,
      availableTimes: prev.availableTimes.map((slot: TimeSlot, i: number) =>
        i === index ? { ...slot, [field]: value } : slot
      )
    }));
  };

  return {
    isEditing, setIsEditing,
    editForm, setEditForm,
    saveSuccess, formError,
    photoPreview,
    usernameStatus, usernameError,
    startEdit, handleCancelEdit, handleSaveProfile,
    handleUsernameChange, handlePhotoUpload,
    handleAddTimeSlot, handleRemoveTimeSlot, handleTimeSlotChange,
  };
}
