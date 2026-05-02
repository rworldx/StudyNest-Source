import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';

// Styles
import '../../styles/themes/theme-meeting.css';

// Contexts & Hooks
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useWebRTC } from '../../hooks/useWebRTC';
import { useMeetingChat } from '../../hooks/useMeetingChat';
import { useRestrictedAction } from '../../hooks/useRestrictedAction';
import { useKeyboardInset } from '../../hooks/useKeyboardInset';

// Extracted Components
import { MeetingHeader } from './MeetingRoom/components/MeetingHeader';
import { ParticipantsPanel } from './MeetingRoom/components/ParticipantsPanel';
import { ChatPanel } from './MeetingRoom/components/ChatPanel';
import { AIAssistantPanel } from './MeetingRoom/components/AIAssistantPanel';
import { MobileControlsModal } from './MeetingRoom/components/MobileControlsModal';
import { MeetingAccessState } from './MeetingRoom/components/MeetingAccessState';
import { MeetingSafariWarning } from './MeetingRoom/components/MeetingSafariWarning';
import { MeetingStage } from './MeetingRoom/components/MeetingStage';
import { MeetingControlsBar } from './MeetingRoom/components/MeetingControlsBar';
import { MeetingEndLeaveModal } from './MeetingRoom/components/MeetingEndLeaveModal';

// Extracted Hooks
import { useMeetingAccessGate } from './MeetingRoom/hooks/useMeetingAccessGate';
import { useMeetingTimer } from './MeetingRoom/hooks/useMeetingTimer';
import { useMeetingSocketLifecycle } from './MeetingRoom/hooks/useMeetingSocketLifecycle';
import { useMeetingDerivedState } from './MeetingRoom/hooks/useMeetingDerivedState';
import { useMeetingLayoutPolicy } from './MeetingRoom/hooks/useMeetingLayoutPolicy';
import { useMeetingRecording } from './MeetingRoom/hooks/useMeetingRecording';
import { useMeetingAIAssistant } from './MeetingRoom/hooks/useMeetingAIAssistant';

// Services & Utils
import { socketService } from '../../services/socketService';
import { UIState, MeetingRoomProps } from './MeetingRoom/types';
import { formatTime, getFileIcon, isSafari } from './MeetingRoom/utils';

export const MeetingRoom: React.FC<MeetingRoomProps> = ({
  meetingId: propMeetingId,
  sessionData: propSessionData,
  roomTitle: propRoomTitle,
  isHost: propIsHost,
  isInstant: propIsInstant,
  onLeave: propOnLeave
}) => {
  const { meetingId: urlMeetingId } = useParams<{ meetingId: string }>();
  const meetingId = propMeetingId || urlMeetingId;
  
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { requireVerified } = useRestrictedAction();
  
  // Local state — role-based permissions
  type UserRole = 'host' | 'co-host' | 'participant' | 'viewer';
  const [userRole, setUserRole] = useState<UserRole>(propIsHost ? 'host' : 'participant');
  const isUserHost = userRole === 'host';
  const [showSafariWarning, setShowSafariWarning] = useState(false);
  const [showSessionInfo, setShowSessionInfo] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [uiState, setUiState] = useState<UIState>({
    showParticipants: false,
    showChat: false,
    showAI: false,
    showMoreMenu: false,
    isFullscreen: false
  });
  const [isScreenShareLoading, setIsScreenShareLoading] = useState(false);
  const [pinnedUserId, setPinnedUserId] = useState<string | null>(null);

  // Toggle pin: pin a user, or unpin if already pinned
  const handlePin = useCallback((userId: string) => {
    setPinnedUserId(prev => (prev === userId ? null : userId));
  }, []);

  // Extract Session Data from Props or Location
  const sessionData = useMemo(() => propSessionData || location.state?.sessionData, [propSessionData, location.state]);

  // Handle Hooks
  const { accessDenied, isCheckingAccess } = useMeetingAccessGate({ meetingId });
  const { timerState, getTimerColor, getTimerBackground } = useMeetingTimer({ sessionData });
  
  const webRTC = useWebRTC({
    meetingId: meetingId || ''
  });

  const chat = useMeetingChat({
    meetingId: meetingId || '',
    userId: user?.id || 'anonymous',
    username: user?.nickname || user?.username || 'User'
  });

  const { isRecording, recordingTime, startRecording, stopRecording, formatRecordingTime } = useMeetingRecording({
    requireVerified,
    participants: webRTC.participants,
    localStream: webRTC.localStream,
  });

  const aiAssistant = useMeetingAIAssistant({
    meetingId,
    sessionTitle: sessionData?.title,
    user,
    requireVerified
  });

  // Layout policy — single source of truth for responsive decisions
  const isSidebarOpen = uiState.showChat || uiState.showAI || uiState.showParticipants;
  const isScreenSharing = webRTC.mediaState.isScreenSharing || false;
  const layoutPolicy = useMeetingLayoutPolicy(
    Array.from(webRTC.participants.values()).length + 1, // +1 for local
    isScreenSharing,
    isSidebarOpen
  );

  const {
    allParticipants,
    sortedTiles,
  } = useMeetingDerivedState({
    user,
    isUserHost,
    userRole,
    webRTC,
    remoteCap: layoutPolicy.remoteCap,
    pinnedUserId,
  });

  // Lifecycle & Socket Handling
  const navigateFunc = useCallback((path: string | number) => {
    if (typeof path === 'number') {
      navigate(path as number);
    } else {
      navigate(path);
    }
  }, [navigate]);

  const handleForceMute = useCallback(() => {
    if (webRTC.mediaState.isAudioOn) {
      webRTC.toggleAudio();
    }
  }, [webRTC]);

  useMeetingSocketLifecycle({ meetingId, setUserRole, navigate: navigateFunc, onForceMute: handleForceMute });
  useKeyboardInset();

  // Safari Detection
  useEffect(() => {
    if (isSafari) setShowSafariWarning(true);
  }, []);

  // WebRTC initialization
  useEffect(() => {
    const initializeMedia = webRTC.initializeMedia;
    const initializeMeeting = () => {
      setTimeout(() => initializeMedia(), 100);
    };

    if (window.requestIdleCallback) {
      window.requestIdleCallback(initializeMeeting, { timeout: 1000 });
    } else {
      initializeMeeting();
    }
  }, [webRTC.initializeMedia]);

  // Actions
  const handleLeave = useCallback(async (endMeeting: boolean = false) => {
    // Signal leave once (prevents double-emit from cleanup effect)
    webRTC.signalLeave(endMeeting);

    // Stop tracks
    [webRTC.localStream, webRTC.screenStream, webRTC.cameraStream].forEach(stream => {
      stream?.getTracks().forEach(track => track.stop());
    });

    // Close all animated panels/modals before unmounting so AnimatePresence
    // can complete its exit cycle — prevents stale framer-motion state that
    // blocks subsequent page transitions in Dashboard.
    setShowEndModal(false);
    setUiState({ showParticipants: false, showChat: false, showAI: false, showMoreMenu: false, isFullscreen: false });

    // Give framer-motion one frame to flush exit animations before unmount
    await new Promise(r => requestAnimationFrame(r));

    if (propOnLeave) {
      propOnLeave();
    } else {
      navigate(-1);
    }
  }, [webRTC, navigate, propOnLeave]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setUiState(prev => ({ ...prev, isFullscreen: true }));
      } else {
        await document.exitFullscreen();
        setUiState(prev => ({ ...prev, isFullscreen: false }));
      }
    } catch (err) {
      console.error('Fullscreen error:', err);
    }
  }, []);

  // Host controls
  const handleMuteParticipant = useCallback((userId: string) => {
    socketService.emit('host_action', { meetingId, action: 'mute_participant', targetUserId: userId });
  }, [meetingId]);

  const handleRemoveParticipant = useCallback((userId: string) => {
    socketService.emit('host_action', { meetingId, action: 'remove_participant', targetUserId: userId });
  }, [meetingId]);

  const handlePromoteParticipant = useCallback((userId: string, role: string) => {
    socketService.emit('host_action', { meetingId, action: 'promote_participant', targetUserId: userId, payload: { role } });
  }, [meetingId]);

  // If checking access or denied, show appropriate state
  if (isCheckingAccess || accessDenied.denied) {
    return createPortal(
      <div className="fixed inset-0 z-[9999]">
        <MeetingAccessState isCheckingAccess={isCheckingAccess} accessDenied={accessDenied} t={t} />
      </div>,
      document.body
    );
  }

  return createPortal(
    <div className="meeting-fixed fixed inset-0 z-[99999] min-h-[100dvh] w-full flex flex-col overflow-hidden" style={{ background: "var(--meeting-bg)", color: "var(--meeting-text)" }}>
      
      {/* 🌑 Meeting Special Vignette Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background: `radial-gradient(60% 60% at 50% 40%, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0) 55%),
                       radial-gradient(80% 80% at 50% 60%, var(--meeting-vignette) 0%, rgba(0,0,0,0) 60%)`
        }}
      />

      <MeetingSafariWarning 
        showSafariWarning={showSafariWarning} 
        setShowSafariWarning={setShowSafariWarning} 
        t={t} 
      />

      <MeetingHeader 
        sessionData={sessionData}
        roomTitle={propRoomTitle || sessionData?.title || 'Study Session'}
        isInstant={!!propIsInstant}
        meetingType={propIsInstant ? 'room' : 'session'}
        meetingId={meetingId || ''}
        timerState={timerState}
        getTimerBackground={getTimerBackground}
        getTimerColor={getTimerColor}
        participantsCount={allParticipants.length}
        toggleParticipants={() => setUiState(prev => ({ ...prev, showParticipants: !prev.showParticipants, showChat: false, showAI: false }))}
        showSessionInfo={showSessionInfo}
        setShowSessionInfo={setShowSessionInfo}
        t={t}
      />
      {/* Content area — height is mathematically: 100dvh - header - controls - safe-area.
           No padding hacks. The controls pill floats over empty space below this box. */}
      <main
        className="flex flex-row relative overflow-hidden"
        style={{ height: 'var(--meeting-content-h)' }}
      >
        <MeetingStage
          webRTC={webRTC}
          sortedTiles={sortedTiles}
          tileCap={layoutPolicy.tileCap}
          gridColCount={layoutPolicy.gridColCount}
          visibleRows={layoutPolicy.visibleRows}
          showParticipantStrip={layoutPolicy.showParticipantStrip}
          pinnedUserId={pinnedUserId}
          onPin={handlePin}
          t={t}
          setUiState={setUiState}
        />

        {/* Sidebar — only one open at a time, managed by SidebarShell inside each panel */}
        <ChatPanel
          isOpen={uiState.showChat}
          messages={chat.messages}
          isTyping={chat.typingUsers}
          chatMessage={chat.newMessage}
          setChatMessage={chat.updateNewMessage}
          onSendMessage={() => chat.sendMessage()}
          onSendFile={chat.sendFile}
          onVoiceTranscriptChange={(val: string) => chat.updateNewMessage(val)}
          onVoiceTranscriptComplete={(text: string) => chat.sendMessage(text)}
          onClose={() => setUiState(prev => ({ ...prev, showChat: false }))}
          formatTime={formatTime}
          t={t}
        />

        <AIAssistantPanel
          isOpen={uiState.showAI}
          messages={aiAssistant.messages}
          messageText={aiAssistant.messageText}
          setMessageText={aiAssistant.setMessageText}
          attachedFiles={aiAssistant.attachedFiles}
          isLoading={aiAssistant.isLoading}
          onSendMessage={aiAssistant.handleSendMessage}
          onFileUpload={aiAssistant.handleFileUpload}
          onRemoveFile={aiAssistant.removeFile}
          onVoiceTranscriptChange={(val: string) => aiAssistant.setMessageText(val)}
          onVoiceTranscriptComplete={(text: string) => { aiAssistant.setMessageText(text); aiAssistant.handleSendMessage(); }}
          fileInputRef={aiAssistant.fileInputRef}
          getFileIcon={getFileIcon}
          formatTime={formatTime}
          clearHistory={aiAssistant.clearHistory}
          onClose={() => setUiState(prev => ({ ...prev, showAI: false }))}
          t={t}
        />

        <ParticipantsPanel
          isOpen={uiState.showParticipants}
          participants={allParticipants}
          isHost={isUserHost}
          currentUserId={user?.id || ''}
          currentUserRole={userRole}
          t={t}
          onClose={() => setUiState(prev => ({ ...prev, showParticipants: false }))}
          onMuteParticipant={handleMuteParticipant}
          onRemoveParticipant={handleRemoveParticipant}
          onPromoteParticipant={handlePromoteParticipant}
        />
      </main>

      <MeetingControlsBar
        uiState={uiState}
        setUiState={setUiState}
        isMuted={!webRTC.mediaState.isAudioOn}
        isVideoOn={webRTC.mediaState.isVideoOn}
        isScreenSharing={webRTC.mediaState.isScreenSharing}
        toggleAudio={webRTC.toggleAudio}
        toggleVideo={webRTC.toggleVideo}
        toggleScreenShare={webRTC.toggleScreenShare}
        onLeaveClick={() => setShowEndModal(true)}
        toggleChat={() => setUiState(prev => ({ ...prev, showChat: !prev.showChat, showAI: false, showParticipants: false }))}
        toggleAI={() => setUiState(prev => ({ ...prev, showAI: !prev.showAI, showChat: false, showParticipants: false }))}
        toggleFullscreen={toggleFullscreen}
        toggleRecording={isRecording ? stopRecording : startRecording}
        isRecording={isRecording}
        recordingTime={recordingTime}
        formatRecordingTime={formatRecordingTime}
        isUserHost={isUserHost}
        userRole={userRole}
        isSafari={isSafari}
        isScreenShareLoading={isScreenShareLoading}
        setIsScreenShareLoading={setIsScreenShareLoading}
        t={t}
      />

      <MeetingEndLeaveModal 
        showEndModal={showEndModal}
        setShowEndModal={setShowEndModal}
        isUserHost={isUserHost}
        handleLeave={handleLeave}
        t={t}
      />

      <AnimatePresence>
        {uiState.showMoreMenu && (
          <MobileControlsModal
            onClose={() => setUiState(prev => ({ ...prev, showMoreMenu: false }))}
            isHost={isUserHost}
            userRole={userRole}
            isRecording={isRecording}
            recordingTime={recordingTime}
            formatRecordingTime={formatRecordingTime}
            onLeave={() => setShowEndModal(true)}
            onToggleFullscreen={toggleFullscreen}
            onToggleRecording={isRecording ? stopRecording : startRecording}
            t={t}
          />
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};

export default MeetingRoom;
