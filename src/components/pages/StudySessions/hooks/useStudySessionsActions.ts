import { useCallback } from 'react';
import { StudySession, User } from '../../../../types';
import { dataService } from '../../../../services/dataService';
import { getSessionStatusUI } from '../../../../utils/sessionUtils';
import { BackendSession } from '../../../../services/api';
import { CreateSessionData } from '../types';

interface UseStudySessionsActionsProps {
  user: User | null;
  requireVerified: (action: string) => boolean;
  prependAvailable: (item: StudySession) => void;
  prependUserSession: (item: StudySession) => void;
  removeAvailableItem: (predicate: (s: StudySession) => boolean) => void;
  removeUserSessionItem: (predicate: (s: StudySession) => boolean) => void;
  t: (key: string) => string;
}

export const useStudySessionsActions = ({
  user,
  requireVerified,
  prependAvailable,
  prependUserSession,
  removeAvailableItem,
  removeUserSessionItem,
  t,
}: UseStudySessionsActionsProps) => {

  const handleCreateSession = useCallback(async (
    newSession: CreateSessionData, 
    setShowCreateForm: (val: boolean) => void, 
    setIsCreating: (val: boolean) => void, 
    setNewSession: (val: CreateSessionData) => void
  ) => {
    if (!requireVerified('createSession')) return;

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const timeRegex = /^\d{2}:\d{2}$/;

    if (!newSession.title.trim()) {
      alert(t('sessions.titleRequired') || 'Session title is required');
      return;
    }
    if (!newSession.subject.trim()) {
      alert(t('sessions.subjectRequired') || 'Subject is required');
      return;
    }
    if (!dateRegex.test(newSession.date)) {
      alert(t('sessions.invalidDate') || 'Please select a valid date');
      return;
    }
    if (!timeRegex.test(newSession.time)) {
      alert(t('sessions.invalidTime') || 'Please select a valid time');
      return;
    }

    const tempId = `temp_${Date.now()}`;
    const startTimeStr = `${newSession.date}T${newSession.time}:00`;
    const startAt = new Date(startTimeStr);

    if (isNaN(startAt.getTime())) {
      alert(t('sessions.invalidDateTime') || 'Invalid date/time');
      return;
    }

    const durationMinutes = parseInt(newSession.hours, 10) * 60 + parseInt(newSession.minutes, 10);
    if (durationMinutes <= 0) {
      alert(t('sessions.invalidDuration') || 'Please select a valid duration');
      return;
    }

    const tempSession: StudySession = {
      id: tempId,
      _id: tempId,
      title: newSession.title,
      description: newSession.description,
      subject: newSession.subject || 'Other',
      type: newSession.type,
      scheduledFor: startAt.toISOString(),
      date: newSession.date,
      time: newSession.time,
      duration: `${newSession.hours}:${newSession.minutes}:${newSession.seconds}`,
      durationMinutes,
      maxParticipants: 50,
      host: { 
        id: user?.id || '', 
        name: user?.nickname || user?.username || 'You',
        avatar: user?.avatar 
      },
      creator: { 
        id: user?.id || '', 
        username: user?.username || '', 
        nickname: user?.nickname, 
        profileImage: user?.avatar 
      },
      participants: [{ 
        user: {
          id: user?.id || '',
          username: user?.username || '',
          nickname: user?.nickname || '',
          avatar: user?.avatar || '',
          isOnline: true
        } as User, 
        joinedAt: new Date().toISOString(), 
        leftAt: null 
      }],
      isActive: false,
      status: 'scheduled',
      createdAt: new Date().toISOString(),
      tags: [],
      requirements: [],
      materials: [],
    };

    if (newSession.type === 'public') {
      prependAvailable(tempSession);
    }
    prependUserSession(tempSession);

    setShowCreateForm(false);
    setIsCreating(true);
    setNewSession({ title: '', subject: '', description: '', type: 'public', date: '', time: '', hours: '01', minutes: '00', seconds: '00', specificUsers: [] });

    try {
      const sessionData: Partial<BackendSession> & { allowedUserIds?: string[] } = {
        title: tempSession.title?.trim(),
        description: tempSession.description?.trim(),
        subject: (() => {
          const s = tempSession.subject?.trim();
          if (!s) return 'Other';
          if (s.length <= 15 && !/[0-9]/.test(s)) {
            return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
          }
          return s;
        })(),
        type: newSession.type as StudySession['type'],
        scheduledFor: tempSession.scheduledFor,
        durationMinutes: Number(tempSession.durationMinutes),
        maxParticipants: 50,
      };

      if (newSession.type === 'specific' && newSession.specificUsers.length) {
        sessionData.allowedUserIds = newSession.specificUsers;
      }

      const createdSession = await dataService.createSession(sessionData);

      if (createdSession) {
        removeAvailableItem((s: StudySession) => s.id === tempId || s._id === tempId);
        removeUserSessionItem((s: StudySession) => s.id === tempId || s._id === tempId);
        prependAvailable(createdSession);
        prependUserSession(createdSession);
      }
    } catch (error: unknown) {
      const err = error as { 
        response?: { 
          data?: { 
            error?: { 
              message?: string; 
              code?: string; 
              details?: Array<{ path?: string; param?: string; field?: string; msg?: string; message?: string }>;
            } 
          } 
        };
        friendly?: string;
        message?: string;
      };
      console.error('Failed to create session:', err);
      const apiError = err?.response?.data?.error;
      let errorMsg = apiError?.message || err?.friendly || err?.message;
      
      if (apiError?.code === 'VALIDATION_ERROR' && Array.isArray(apiError.details)) {
        errorMsg = `${t('common.invalidData') || 'Invalid data'}:\n${apiError.details
          .map((d) => `• ${d.path || d.param || d.field}: ${d.msg || d.message}`)
          .join('\n')}`;
      }
      
      alert(`${t('sessions.createFailed') || 'Failed to create session'}:\n${errorMsg}`);
      removeAvailableItem((s: StudySession) => s.id === tempId || s._id === tempId);
      removeUserSessionItem((s: StudySession) => s.id === tempId || s._id === tempId);
    } finally {
      setIsCreating(false);
    }
  }, [user, requireVerified, prependAvailable, prependUserSession, removeAvailableItem, removeUserSessionItem, t]);

  const handleJoinSession = useCallback(async (session: StudySession) => {
    if (!user?.id) return;
    if (!requireVerified('joinSession')) return;

    const { status } = getSessionStatusUI(session);

    try {
      const success = await dataService.joinSession(session.id);
      if (success) {
        if (status === 'upcoming') {
          alert(t('notes.joined') || 'Successfully registered for the session!');
          window.location.reload();
          return;
        }
        window.location.href = `/sessions/${session.id}/room`;
      }
    } catch (error) {
      console.error('Failed to join session:', error);
      alert('Failed to join session. Please check your connection and try again.');
    }
  }, [user?.id, t, requireVerified]);

  const handleEnterRoom = useCallback((sessionId: string) => {
    window.location.href = `/sessions/${sessionId}/room`;
  }, []);

  const handleDeleteSession = useCallback(async (sessionId: string) => {
    if (!confirm(t('sessions.confirmDelete') || 'Are you sure you want to delete this session? This action cannot be undone.')) {
      return;
    }

    try {
      const success = await dataService.deleteSession(sessionId);
      if (success) {
        window.location.reload();
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
      alert('Failed to delete session. Please try again.');
    }
  }, [t]);

  const handleUnregister = useCallback(async (sessionId: string) => {
    if (!confirm(t('sessions.confirmUnregister') || 'Are you sure you want to unregister from this session?')) {
      return;
    }
    try {
      const success = await dataService.leaveSession(sessionId);
      if (success) {
        window.location.reload();
      }
    } catch (error) {
      console.error('Failed to unregister from session:', error);
      alert('Failed to unregister. Please try again.');
    }
  }, [t]);

  const handleCancelSession = useCallback(async (sessionId: string) => {
    if (!confirm(t('sessions.confirmCancel') || 'Are you sure you want to cancel this session? All participants will be notified.')) {
      return;
    }
    try {
      const success = await dataService.cancelSession(sessionId);
      if (success) {
        window.location.reload();
      }
    } catch (error) {
      console.error('Failed to cancel session:', error);
      alert('Failed to cancel session. Please try again.');
    }
  }, [t]);

  return {
    handleCreateSession,
    handleJoinSession,
    handleEnterRoom,
    handleDeleteSession,
    handleUnregister,
    handleCancelSession,
  };
};
