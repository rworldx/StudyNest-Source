import { useEffect } from 'react';
import { socketService } from '../../../../services/socketService';
import { StudySession } from '../../../../types';

interface UseStudySessionsRealtimeProps {
  prependAvailable: (item: StudySession) => void;
  updateAvailableItem: (predicate: (s: StudySession) => boolean, update: (item: StudySession) => StudySession) => void;
  updateUserSessionItem: (predicate: (s: StudySession) => boolean, update: (item: StudySession) => StudySession) => void;
}

export const useStudySessionsRealtime = ({
  prependAvailable,
  updateAvailableItem,
  updateUserSessionItem,
}: UseStudySessionsRealtimeProps) => {
  useEffect(() => {
    const handleCreated = (data: { session: StudySession }) => {
      if (!data?.session) return;
      if (data.session.type === 'public') {
        prependAvailable(data.session);
      }
    };

    const handleStarted = (data: { session: StudySession }) => {
      if (!data?.session) return;
      const predicate = (s: StudySession) => String(s.id || s._id) === String(data.session.id || data.session._id);
      updateAvailableItem(predicate, () => data.session);
      updateUserSessionItem(predicate, () => data.session);
    };

    const handleEnded = (data: { session: StudySession }) => {
      if (!data?.session) return;
      const predicate = (s: StudySession) => String(s.id || s._id) === String(data.session.id || data.session._id);
      updateAvailableItem(predicate, () => data.session);
      updateUserSessionItem(predicate, () => data.session);
    };

    const handleJoined = (data: { session: StudySession }) => {
      if (!data?.session) return;
      const predicate = (s: StudySession) => String(s.id || s._id) === String(data.session.id || data.session._id);
      updateAvailableItem(predicate, () => data.session);
      updateUserSessionItem(predicate, () => data.session);
    };

    const handleLeft = (data: { session: StudySession }) => {
      if (!data?.session) return;
      const predicate = (s: StudySession) => String(s.id || s._id) === String(data.session.id || data.session._id);
      updateAvailableItem(predicate, () => data.session);
      updateUserSessionItem(predicate, () => data.session);
    };

    socketService.on('session_created', handleCreated);
    socketService.on('session_started', handleStarted);
    socketService.on('session_ended', handleEnded);
    socketService.on('participant_joined_session', handleJoined);
    socketService.on('participant_left_session', handleLeft);

    return () => {
      socketService.off('session_created', handleCreated);
      socketService.off('session_started', handleStarted);
      socketService.off('session_ended', handleEnded);
      socketService.off('participant_joined_session', handleJoined);
      socketService.off('participant_left_session', handleLeft);
    };
  }, [prependAvailable, updateAvailableItem, updateUserSessionItem]);
};
