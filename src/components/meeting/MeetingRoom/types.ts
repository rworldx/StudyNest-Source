import { PeerConnection, MediaState } from '../../../hooks/useWebRTC';
import { Message } from '../../../types';

export interface WebRTCHandle {
  participants: Map<string, PeerConnection>;
  localStream: MediaStream | null;
  cameraStream: MediaStream | null;
  screenStream: MediaStream | null;
  mediaState: MediaState;
  isConnected: boolean;
  isLocalSpeaking?: boolean;
  error: string | null;
  localVideoRef: React.RefObject<HTMLVideoElement>;
  initializeMedia: () => Promise<void>;
  toggleAudio: () => Promise<void>;
  toggleVideo: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  stopScreenShare: () => Promise<void>;
  setParticipants: React.Dispatch<React.SetStateAction<Map<string, PeerConnection>>>;
  setMediaState: React.Dispatch<React.SetStateAction<MediaState>>;
}

export interface Participant {
  id: string;
  name?: string;
  username?: string;
  avatar?: string;
  role: 'host' | 'co-host' | 'participant' | 'viewer';
  isHost: boolean;
  hasVideo: boolean;
  isMuted: boolean;
  isSpeaking?: boolean;
  isScreenSharing?: boolean;
  isLocal?: boolean;
  connectionQuality?: 'excellent' | 'good' | 'fair' | 'poor';
  isMobile?: boolean;
  isPinned?: boolean;
}

export interface UIState {
  showParticipants: boolean;
  showChat: boolean;
  showAI: boolean;
  showMoreMenu: boolean;
  isFullscreen: boolean;
}

export interface SessionParticipant {
  user: {
    _id?: string;
    id?: string;
    username: string;
    nickname: string;
    avatar?: string;
    profileImage?: string;
  } | string;
  joinedAt?: string | Date;
  leftAt?: string | Date;
}

export interface SessionData {
  id?: string;
  _id?: string;
  title?: string;
  description?: string;
  type?: string;
  status?: string;
  startTime?: string | Date;
  endTime?: string | Date;
  date?: string;
  time?: string;
  hostId?: string;
  participants?: (string | SessionParticipant)[];
  meetingId?: string;
  maxParticipants?: number;
  isActive?: boolean;
  subject?: string;
  duration?: string;
  host?: {
    id?: string;
    _id?: string;
    username?: string;
    nickname?: string;
    name?: string;
    avatar?: string;
    profileImage?: string;
  };
}

export interface MeetingRoomProps {
  meetingId?: string;
  sessionId?: string;
  roomTitle?: string;
  sessionData?: SessionData;
  isHost?: boolean;
  isInstant?: boolean;
  onLeave?: () => void;
}

export interface AIMessage {
  id: string;
  content: string;
  timestamp: Date;
  sender: {
    id: string;
    username: string;
    avatar: string;
  };
  type: 'ai' | 'text' | 'file';
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  attachedFiles?: { name: string; url: string; }[];
}

export interface TimerState {
  remaining: number;
  formattedRemaining: string;
  progress: number;
  isEndingSoon: boolean;
}

export interface ChatPanelProps {
  isOpen: boolean;
  messages: Message[];
  isTyping: string[];
  chatMessage: string;
  setChatMessage: (val: string) => void;
  onSendMessage: () => void;
  onSendFile: (file: File) => void;
  onVoiceTranscriptChange: (val: string) => void;
  onVoiceTranscriptComplete: (text: string) => void;
  onClose: () => void;
  formatTime: (date: Date) => string;
  t: (key: string) => string;
}

export interface AIAssistantPanelProps {
  isOpen: boolean;
  messages: AIMessage[];
  messageText: string;
  setMessageText: (text: string) => void;
  attachedFiles: File[];
  isLoading: boolean;
  onSendMessage: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: (index: number) => void;
  onVoiceTranscriptChange: (val: string) => void;
  onVoiceTranscriptComplete: (text: string) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  getFileIcon: (filename: string) => React.ReactNode;
  formatTime: (date: Date) => string;
  clearHistory: () => void;
  onClose: () => void;
  t: (key: string) => string;
}

export interface MobileControlsModalProps {
  onClose: () => void;
  isHost: boolean;
  userRole?: 'host' | 'co-host' | 'participant' | 'viewer';
  isRecording: boolean;
  recordingTime: number;
  formatRecordingTime: (ms: number) => string;
  onLeave: () => void;
  onToggleFullscreen: () => void;
  onToggleRecording: () => void;
  t: (key: string) => string;
}

export interface ParticipantsPanelProps {
  isOpen: boolean;
  participants: Participant[];
  isHost: boolean;
  currentUserId: string;
  currentUserRole?: 'host' | 'co-host' | 'participant' | 'viewer';
  onClose: () => void;
  onMuteParticipant?: (userId: string) => void;
  onRemoveParticipant?: (userId: string) => void;
  onPromoteParticipant?: (userId: string, role: string) => void;
  t: (key: string) => string;
}
