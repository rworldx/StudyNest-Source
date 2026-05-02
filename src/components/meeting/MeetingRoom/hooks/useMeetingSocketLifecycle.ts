import { useEffect } from 'react';
import { socketService } from '../../../../services/socketService';
import { SOCKET_EVENTS } from '../../../../constants/socketEvents';

type UserRole = 'host' | 'co-host' | 'participant' | 'viewer';

interface UseMeetingSocketLifecycleProps {
  meetingId: string | undefined;
  setUserRole: (role: UserRole) => void;
  navigate: (path: string | number) => void;
  /** Called when the host force-mutes this user */
  onForceMute?: () => void;
}

export const useMeetingSocketLifecycle = ({
  meetingId,
  setUserRole,
  navigate,
  onForceMute
}: UseMeetingSocketLifecycleProps) => {

  useEffect(() => {
    if (!meetingId) return;

    const handleHostChanged = ({ newHostId }: { newHostId: string }) => {
      console.log('Host changed to:', newHostId);
    };

    const handleYouAreHost = () => {
      setUserRole('host');
    };

    const handleMeetingEnded = ({ reason }: { reason: string }) => {
      console.log('Meeting ended:', reason);
      alert('The meeting has been ended by the host.');
      navigate('/');
    };

    const handleRoleUpdated = ({ role }: { role: string }) => {
      setUserRole(role as UserRole);
    };

    const handleRemovedFromMeeting = () => {
      alert('You have been removed from the meeting by the host.');
      navigate('/');
    };

    const handleForceMute = () => {
      if (onForceMute) onForceMute();
    };

    // MEETING_STATE is the authoritative initial role payload from the server
    // when the local user joins. Without this, hosts default to 'participant'
    // until a separate role update event arrives (which never does for the
    // initial host of an instant room — see backend/sockets/socketHandlers.js
    // JOIN_MEETING handler that only emits role inside MEETING_STATE).
    const handleMeetingState = (data: { role?: string }) => {
      if (data?.role) setUserRole(data.role as UserRole);
    };

    socketService.on('host_changed', handleHostChanged);
    socketService.on('you_are_host', handleYouAreHost);
    socketService.on('meeting_ended', handleMeetingEnded);
    socketService.on('meeting_ended_by_host', handleMeetingEnded);
    socketService.on('role_updated', handleRoleUpdated);
    socketService.on('removed_from_meeting', handleRemovedFromMeeting);
    socketService.on('force_mute', handleForceMute);
    socketService.on(SOCKET_EVENTS.MEETING_STATE, handleMeetingState);

    return () => {
      socketService.off('host_changed', handleHostChanged);
      socketService.off('you_are_host', handleYouAreHost);
      socketService.off('meeting_ended', handleMeetingEnded);
      socketService.off('meeting_ended_by_host', handleMeetingEnded);
      socketService.off('role_updated', handleRoleUpdated);
      socketService.off('removed_from_meeting', handleRemovedFromMeeting);
      socketService.off('force_mute', handleForceMute);
      socketService.off(SOCKET_EVENTS.MEETING_STATE, handleMeetingState);
    };
  }, [meetingId, setUserRole, navigate, onForceMute]);
};
