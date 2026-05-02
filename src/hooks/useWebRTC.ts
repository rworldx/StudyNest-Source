import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { socketService } from '../services/socketService';
import { SOCKET_EVENTS } from '../constants/socketEvents';

// ── Canonical types (mirror shared/meetingContracts.cjs) ──────────────────

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'disconnected';

export interface MediaState {
  isAudioOn: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
}

export interface NetworkQuality {
  level: 'excellent' | 'good' | 'fair' | 'poor';
  latency: number;
  packetsLost: number;
  bandwidth: number;
}

export interface PeerConnection {
  userId: string;
  username: string;
  nickname?: string;
  profileImage?: string;
  role: 'host' | 'co-host' | 'participant' | 'viewer';
  connection: RTCPeerConnection | null;
  stream?: MediaStream;
  mediaState: MediaState;
  networkQuality: NetworkQuality;
  isSpeaking?: boolean;
  audioLevel?: number;
  // Normalized fields from shared contract
  isRecording?: boolean;
  isHandRaised?: boolean;
  connectionState?: ConnectionState;
}

interface UseWebRTCOptions {
  meetingId: string;
  userId?: string;
  username?: string;
  onParticipantJoined?: (participant: PeerConnection) => void;
  onParticipantLeft?: (userId: string) => void;
  onNetworkQualityChanged?: (userId: string, quality: NetworkQuality) => void;
}

// Wire format from backend (normalized participant)
interface WireParticipant {
  userId: string;
  username: string;
  nickname?: string;
  avatar?: string;
  profileImage?: string;
  role: 'host' | 'co-host' | 'participant' | 'viewer';
  joinedAt?: string;
  isAudioOn: boolean;
  isVideoOn: boolean;
  isScreenSharing: boolean;
  isRecording: boolean;
  isHandRaised: boolean;
  connectionState: ConnectionState;
  // Legacy fields from older backend
  _id?: string;
}

const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1280, max: 1920 },
  height: { ideal: 720, max: 1080 },
  frameRate: { ideal: 30, max: 60 },
};

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: 1,
  sampleRate: 48000,
};

const ANSWER_TIMEOUT_MS = 10_000;
const DISCONNECTED_GRACE_MS = 8_000;
const HEARTBEAT_INTERVAL_MS = 15_000;

/** Convert a wire participant to PeerConnection (no RTCPeerConnection yet) */
function wireToPeer(p: WireParticipant): PeerConnection {
  return {
    userId: p.userId || p._id || '',
    username: p.username || '',
    nickname: p.nickname || '',
    profileImage: p.avatar || p.profileImage || '',
    role: p.role || 'participant',
    connection: null,
    mediaState: {
      isAudioOn: !!p.isAudioOn,
      isVideoOn: !!p.isVideoOn,
      isScreenSharing: !!p.isScreenSharing,
    },
    networkQuality: { level: 'excellent', latency: 0, packetsLost: 0, bandwidth: 0 },
    isRecording: !!p.isRecording,
    isHandRaised: !!p.isHandRaised,
    connectionState: p.connectionState || 'connected',
  };
}

export const useWebRTC = ({
  meetingId,
  onParticipantJoined,
  onParticipantLeft,
  onNetworkQualityChanged
}: UseWebRTCOptions) => {
  const [participants, setParticipants] = useState<Map<string, PeerConnection>>(new Map());
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [mediaState, setMediaState] = useState<MediaState>({
    isAudioOn: false,
    isVideoOn: false,
    isScreenSharing: false
  });
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joinFailed, setJoinFailed] = useState(false);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);

  // Voice activity monitor (independent of audio mixer)
  const voiceMonitorCtxRef = useRef<AudioContext | null>(null);
  const voiceMonitorRafRef = useRef<number | null>(null);
  const voiceMonitorSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream>(new MediaStream());
  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  const stopScreenShareRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const wasVideoOnBeforeScreenShare = useRef(false);
  // Holds the active screen share track so createPeerConnection/renegotiate
  // can send it to new peers or during reconnection (prevents vanish bug)
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);

  // AudioContext for mixing mic + screen share audio into one track
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const screenAudioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  // Negotiation lock refs
  const makingOfferRef = useRef<Set<string>>(new Set());
  const awaitingAnswerRef = useRef<Set<string>>(new Set());
  const pendingNegotiationRef = useRef<Set<string>>(new Set());
  const answerTimeoutRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const disconnectedTimerRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const hasLeftRef = useRef(false);
  // Ref that always holds latest mediaState — prevents stale closure in socket emissions
  const mediaStateRef = useRef<MediaState>(mediaState);

  const iceServers = useMemo(() => [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ], []);

  // ─── Negotiation lock helpers ───────────────────────────────────────────
  const clearNegotiationLocks = useCallback((peerId: string) => {
    makingOfferRef.current.delete(peerId);
    awaitingAnswerRef.current.delete(peerId);
    pendingNegotiationRef.current.delete(peerId);
    const timer = answerTimeoutRef.current.get(peerId);
    if (timer) { clearTimeout(timer); answerTimeoutRef.current.delete(peerId); }
    const dTimer = disconnectedTimerRef.current.get(peerId);
    if (dTimer) { clearTimeout(dTimer); disconnectedTimerRef.current.delete(peerId); }
  }, []);

  const resetNegotiationLocks = useCallback((peerId: string) => {
    makingOfferRef.current.delete(peerId);
    awaitingAnswerRef.current.delete(peerId);
    const timer = answerTimeoutRef.current.get(peerId);
    if (timer) { clearTimeout(timer); answerTimeoutRef.current.delete(peerId); }
  }, []);

  // ─── Renegotiate with 2-state lock ──────────────────────────────────────
  const renegotiate = useCallback(async (
    pc: RTCPeerConnection,
    peerId: string,
    iceRestart = false
  ) => {
    if (awaitingAnswerRef.current.has(peerId) || makingOfferRef.current.has(peerId)) {
      pendingNegotiationRef.current.add(peerId);
      return;
    }
    if (pc.signalingState !== 'stable') {
      pendingNegotiationRef.current.add(peerId);
      return;
    }
    if (pc.connectionState === 'closed') return;

    makingOfferRef.current.add(peerId);
    try {
      const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
      await pc.setLocalDescription(offer);
      awaitingAnswerRef.current.add(peerId);

      socketService.emit(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, {
        meetingId,
        offer: pc.localDescription,
        targetUserId: peerId,
      });

      const timer = setTimeout(() => {
        if (awaitingAnswerRef.current.has(peerId)) {
          awaitingAnswerRef.current.delete(peerId);
          answerTimeoutRef.current.delete(peerId);
          const currentPc = peerConnections.current.get(peerId);
          if (
            pendingNegotiationRef.current.has(peerId) &&
            currentPc && currentPc.connectionState !== 'closed' && currentPc.signalingState === 'stable'
          ) {
            pendingNegotiationRef.current.delete(peerId);
            void renegotiate(currentPc, peerId);
          }
        }
      }, ANSWER_TIMEOUT_MS);
      answerTimeoutRef.current.set(peerId, timer);
    } catch (e) {
      console.warn('Renegotiation failed:', e);
      awaitingAnswerRef.current.delete(peerId);
    } finally {
      makingOfferRef.current.delete(peerId);
    }
  }, [meetingId]);

  // ─── SafeReplaceTrack ──────────────────────────────────────────────────
  const safeReplaceTrack = useCallback(async (
    sender: RTCRtpSender,
    track: MediaStreamTrack | null,
    pc: RTCPeerConnection,
    peerId: string
  ) => {
    try {
      await sender.replaceTrack(track);
    } catch (e) {
      console.warn('replaceTrack failed, attempting removeTrack fallback:', e);
      if (!track) {
        try { pc.removeTrack(sender); await renegotiate(pc, peerId); }
        catch (e2) { console.warn('removeTrack fallback also failed:', e2); }
      }
    }
  }, [renegotiate]);

  // ─── Update track across all peers ─────────────────────────────────────
  const updatePeerTrack = useCallback((kind: 'audio' | 'video', track: MediaStreamTrack | null) => {
    peerConnections.current.forEach(async (pc, peerId) => {
      const transceiver = pc.getTransceivers().find(t => {
        const senderKind = t.sender?.track?.kind;
        const receiverKind = t.receiver?.track?.kind;
        return senderKind === kind || receiverKind === kind;
      });

      if (transceiver) {
        try { transceiver.direction = track ? 'sendrecv' : 'recvonly'; }
        catch (e) { console.warn('Failed to set transceiver direction:', e); }
        await safeReplaceTrack(transceiver.sender, track, pc, peerId);
      } else if (track) {
        try { pc.addTrack(track, localStreamRef.current); }
        catch (e) { console.warn('addTrack failed:', e); }
      }
    });
  }, [safeReplaceTrack]);

  // ─── Local voice activity monitor ──────────────────────────────────────
  // Samples the local mic track via an AnalyserNode and updates
  // `isLocalSpeaking` so the local tile can render the green speaking ring.
  const stopLocalVoiceMonitor = useCallback(() => {
    if (voiceMonitorRafRef.current !== null) {
      cancelAnimationFrame(voiceMonitorRafRef.current);
      voiceMonitorRafRef.current = null;
    }
    try { voiceMonitorSourceRef.current?.disconnect(); } catch { /* ok */ }
    voiceMonitorSourceRef.current = null;
    if (voiceMonitorCtxRef.current && voiceMonitorCtxRef.current.state !== 'closed') {
      voiceMonitorCtxRef.current.close().catch(() => {});
    }
    voiceMonitorCtxRef.current = null;
    setIsLocalSpeaking(false);
  }, []);

  const startLocalVoiceMonitor = useCallback((track: MediaStreamTrack | null) => {
    stopLocalVoiceMonitor();
    if (!track) return;
    try {
      const ctx = new AudioContext();
      voiceMonitorCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(new MediaStream([track]));
      voiceMonitorSourceRef.current = source;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.6;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const SPEAK_ON = 18;
      const SPEAK_OFF = 10;
      let speaking = false;
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        if (!speaking && avg > SPEAK_ON) { speaking = true; setIsLocalSpeaking(true); }
        else if (speaking && avg < SPEAK_OFF) { speaking = false; setIsLocalSpeaking(false); }
        voiceMonitorRafRef.current = requestAnimationFrame(tick);
      };
      voiceMonitorRafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      console.warn('Failed to start local voice monitor:', e);
    }
  }, [stopLocalVoiceMonitor]);

  // ─── Audio mixer: mix mic + screen share audio into one track ───────────
  // When screen sharing with audio, we need to send BOTH mic audio and
  // screen/tab audio through the single audio transceiver. AudioContext
  // mixes them into one MediaStreamTrack that replaces the peer audio track.

  /** Start (or get existing) AudioContext + destination for mixing. */
  const getOrCreateAudioMixer = useCallback(() => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
      audioContextRef.current = new AudioContext({ sampleRate: 48000 });
      audioDestinationRef.current = audioContextRef.current.createMediaStreamDestination();
    }
    return {
      ctx: audioContextRef.current,
      destination: audioDestinationRef.current!,
    };
  }, []);

  /** Tear down the audio mixer and disconnect all sources. */
  const teardownAudioMixer = useCallback(() => {
    try { micSourceRef.current?.disconnect(); } catch { /* ok */ }
    try { screenAudioSourceRef.current?.disconnect(); } catch { /* ok */ }
    micSourceRef.current = null;
    screenAudioSourceRef.current = null;
    audioDestinationRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
    audioContextRef.current = null;
  }, []);

  /**
   * Rebuild the mixed audio track from current sources and push it to all peers.
   * Called whenever mic or screen audio changes while screen sharing.
   */
  const rebuildMixedAudio = useCallback((
    micTrack: MediaStreamTrack | null,
    screenAudioTrack: MediaStreamTrack | null,
  ) => {
    // If no screen audio, just send mic directly (no mixer needed)
    if (!screenAudioTrack) {
      teardownAudioMixer();
      updatePeerTrack('audio', micTrack);
      return;
    }

    const { ctx, destination } = getOrCreateAudioMixer();

    // Disconnect old sources
    try { micSourceRef.current?.disconnect(); } catch { /* ok */ }
    try { screenAudioSourceRef.current?.disconnect(); } catch { /* ok */ }
    micSourceRef.current = null;
    screenAudioSourceRef.current = null;

    // Connect screen audio
    const screenSource = ctx.createMediaStreamSource(new MediaStream([screenAudioTrack]));
    screenSource.connect(destination);
    screenAudioSourceRef.current = screenSource;

    // Connect mic if available
    if (micTrack) {
      const micSource = ctx.createMediaStreamSource(new MediaStream([micTrack]));
      micSource.connect(destination);
      micSourceRef.current = micSource;
    }

    // Send mixed output to all peers
    const mixedTrack = destination.stream.getAudioTracks()[0] || null;
    updatePeerTrack('audio', mixedTrack);
  }, [getOrCreateAudioMixer, teardownAudioMixer, updatePeerTrack]);

  // ─── initializeMedia: NO getUserMedia — zero device capture on join ────
  const initializeMedia = useCallback(async () => {
    if (joinFailed) return;
    try {
      setError(null);

      const emptyStream = new MediaStream();
      localStreamRef.current = emptyStream;
      setLocalStream(emptyStream);

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = emptyStream;
        localVideoRef.current.muted = true;
      }

      setMediaState({ isAudioOn: false, isVideoOn: false, isScreenSharing: false });
      console.log('Meeting room initialized, pending backend join confirmation...');
      socketService.emit(SOCKET_EVENTS.JOIN_MEETING, { meetingId });
    } catch (err) {
      console.error('Failed to initialize meeting:', err);
      setError('Failed to join meeting.');
      setIsConnected(false);
    }
  }, [joinFailed, meetingId]);

  // Keep mediaStateRef in sync with latest mediaState
  useEffect(() => { mediaStateRef.current = mediaState; }, [mediaState]);

  // ─── createPeerConnection ──────────────────────────────────────────────
  const createPeerConnection = useCallback((userId: string) => {
    const existingPc = peerConnections.current.get(userId);
    if (existingPc) {
      existingPc.close();
      peerConnections.current.delete(userId);
    }
    clearNegotiationLocks(userId);

    const pc = new RTCPeerConnection({ iceServers });

    const stream = localStreamRef.current;
    const audioTrack = stream.getAudioTracks()[0] || null;
    // When screen sharing, localStream has no video track — use screenTrackRef
    const videoTrack = screenTrackRef.current || stream.getVideoTracks()[0] || null;

    if (audioTrack) {
      pc.addTrack(audioTrack, stream);
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }
    if (videoTrack) {
      pc.addTrack(videoTrack, stream);
    } else {
      pc.addTransceiver('video', { direction: 'recvonly' });
    }

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      setParticipants(prev => {
        const newMap = new Map(prev);
        const participant = newMap.get(userId);
        if (participant) {
          newMap.set(userId, { ...participant, stream: remoteStream });
        }
        return newMap;
      });
    };

    // Renegotiation handler — fires when tracks are added/replaced/removed.
    // Without this, replaceTrack() on screen share never creates a new SDP offer
    // and the remote peer never receives the updated track description.
    pc.onnegotiationneeded = () => {
      void renegotiate(pc, userId);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketService.emit(SOCKET_EVENTS.MEETING_WEBRTC_ICE_CANDIDATE, {
          meetingId,
          candidate: event.candidate,
          targetUserId: userId
        });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`Connection state with ${userId}:`, pc.connectionState);

      const dTimer = disconnectedTimerRef.current.get(userId);
      if (dTimer) { clearTimeout(dTimer); disconnectedTimerRef.current.delete(userId); }

      // Update participant connectionState in UI
      const stateMap: Record<string, ConnectionState> = {
        'new': 'connecting',
        'connecting': 'connecting',
        'connected': 'connected',
        'disconnected': 'reconnecting',
        'failed': 'failed',
        'closed': 'disconnected',
      };
      const uiState = stateMap[pc.connectionState] || 'connecting';
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(userId);
        if (p) { newMap.set(userId, { ...p, connectionState: uiState }); }
        return newMap;
      });

      switch (pc.connectionState) {
        case 'failed':
          resetNegotiationLocks(userId);
          pendingNegotiationRef.current.add(userId);
          void renegotiate(pc, userId, true);
          break;

        case 'disconnected':
          disconnectedTimerRef.current.set(userId, setTimeout(() => {
            disconnectedTimerRef.current.delete(userId);
            const currentPc = peerConnections.current.get(userId);
            if (currentPc && currentPc.connectionState === 'disconnected') {
              resetNegotiationLocks(userId);
              pendingNegotiationRef.current.add(userId);
              void renegotiate(currentPc, userId, true);
            }
          }, DISCONNECTED_GRACE_MS));
          break;

        case 'closed':
          clearNegotiationLocks(userId);
          break;
      }
    };

    peerConnections.current.set(userId, pc);
    return pc;
  }, [meetingId, clearNegotiationLocks, resetNegotiationLocks, renegotiate, iceServers]);

  // ─── toggleAudio ───────────────────────────────────────────────────────
  const toggleAudio = useCallback(async () => {
    const stream = localStreamRef.current;
    const existingTrack = stream.getAudioTracks()[0];

    if (existingTrack) {
      existingTrack.stop();
      stream.removeTrack(existingTrack);
      stopLocalVoiceMonitor();

      // If screen sharing with audio, rebuild mix without mic; otherwise send null
      if (mediaStateRef.current.isScreenSharing && screenAudioSourceRef.current) {
        const screenAudioTrack = screenStream?.getAudioTracks()[0] || null;
        rebuildMixedAudio(null, screenAudioTrack);
      } else {
        updatePeerTrack('audio', null);
      }

      if (localVideoRef.current) { localVideoRef.current.srcObject = localStreamRef.current; }

      setMediaState(prev => ({ ...prev, isAudioOn: false }));
      socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
        meetingId,
        mediaState: { ...mediaStateRef.current, isAudioOn: false }
      });
    } else {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS, video: false });
        const audioTrack = micStream.getAudioTracks()[0];
        stream.addTrack(audioTrack);
        startLocalVoiceMonitor(audioTrack);

        // If screen sharing with audio, rebuild mix with mic; otherwise send directly
        if (mediaStateRef.current.isScreenSharing && screenAudioSourceRef.current) {
          const screenAudioTrack = screenStream?.getAudioTracks()[0] || null;
          rebuildMixedAudio(audioTrack, screenAudioTrack);
        } else {
          updatePeerTrack('audio', audioTrack);
        }

        setLocalStream(new MediaStream(stream.getTracks()));
        setMediaState(prev => ({ ...prev, isAudioOn: true }));
        socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
          meetingId,
          mediaState: { ...mediaStateRef.current, isAudioOn: true }
        });
      } catch (err) {
        console.error('Failed to acquire microphone:', err);
        setError('Failed to access microphone. Please check permissions.');
      }
    }
  }, [meetingId, updatePeerTrack, rebuildMixedAudio, screenStream, startLocalVoiceMonitor, stopLocalVoiceMonitor]);

  // ─── toggleVideo ───────────────────────────────────────────────────────
  const toggleVideo = useCallback(async () => {
    const stream = localStreamRef.current;
    const existingTrack = stream.getVideoTracks()[0];

    if (existingTrack) {
      existingTrack.stop();
      stream.removeTrack(existingTrack);
      updatePeerTrack('video', null);

      if (localVideoRef.current) { localVideoRef.current.srcObject = localStreamRef.current; }

      setLocalStream(new MediaStream(stream.getTracks()));
      setMediaState(prev => ({ ...prev, isVideoOn: false }));
      socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
        meetingId,
        mediaState: { ...mediaStateRef.current, isVideoOn: false }
      });
    } else {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: VIDEO_CONSTRAINTS, audio: false });
        const videoTrack = camStream.getVideoTracks()[0];
        stream.addTrack(videoTrack);
        updatePeerTrack('video', videoTrack);

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          localVideoRef.current.muted = true;
        }

        setLocalStream(new MediaStream(stream.getTracks()));
        setMediaState(prev => ({ ...prev, isVideoOn: true }));
        socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
          meetingId,
          mediaState: { ...mediaStateRef.current, isVideoOn: true }
        });
      } catch (err) {
        console.error('Failed to acquire camera:', err);
        setError('Failed to access camera. Please check permissions.');
      }
    }
  }, [meetingId, updatePeerTrack]);

  // ─── toggleScreenShare ─────────────────────────────────────────────────
  const toggleScreenShare = useCallback(async () => {
    try {
      if (!mediaState.isScreenSharing) {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          setError('Screen sharing is not supported in this browser.');
          return;
        }

        let displayStream: MediaStream;
        try {
          displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: {
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30, max: 60 },
            },
            audio: true,
          });
        } catch (displayError: unknown) {
          const errObj = displayError as { name?: string; message?: string };
          if (errObj?.name === 'NotAllowedError') {
            setError('Screen sharing was denied. Please allow screen sharing in your browser.');
          } else {
            setError(`Screen sharing failed: ${errObj?.message || 'Unknown error'}`);
          }
          return;
        }

        displayStream.getVideoTracks()[0].addEventListener('ended', () => {
          stopScreenShareRef.current();
        });

        wasVideoOnBeforeScreenShare.current = mediaState.isVideoOn;

        const stream = localStreamRef.current;
        // Keep camera track alive for LOCAL preview during screen share.
        // Move it out of localStreamRef (which feeds peers) into a separate
        // stream held by cameraStream state. The video transceiver to each
        // peer will carry the screen track instead.
        const existingCamTrack = stream.getVideoTracks()[0] || null;
        if (existingCamTrack) {
          stream.removeTrack(existingCamTrack);
          const camPreview = new MediaStream([existingCamTrack]);
          setCameraStream(camPreview);
        } else {
          setCameraStream(null);
        }

        const screenVideoTrack = displayStream.getVideoTracks()[0];
        screenTrackRef.current = screenVideoTrack;
        updatePeerTrack('video', screenVideoTrack);

        // Mix screen audio (YouTube/tab audio) with mic audio into one track
        const screenAudioTrack = displayStream.getAudioTracks()[0] || null;
        const micTrack = stream.getAudioTracks()[0] || null;
        rebuildMixedAudio(micTrack, screenAudioTrack);

        setScreenStream(displayStream);
        setMediaState(prev => ({ ...prev, isScreenSharing: true }));

        socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
          meetingId,
          mediaState: { ...mediaStateRef.current, isScreenSharing: true }
        });
      } else {
        stopScreenShareRef.current();
      }
    } catch (err: unknown) {
      console.error('Screen share error:', err);
      setError('Failed to start screen sharing.');
    }
  }, [mediaState, meetingId, updatePeerTrack, rebuildMixedAudio]);

  // ─── stopScreenShare ───────────────────────────────────────────────────
  const stopScreenShare = useCallback(async () => {
    try {
      if (!mediaState.isScreenSharing) return;

      screenTrackRef.current = null;

      if (screenStream) {
        screenStream.getTracks().forEach(track => track.stop());
      }

      // Tear down audio mixer — restore direct mic track to peers
      const micTrack = localStreamRef.current.getAudioTracks()[0] || null;
      teardownAudioMixer();
      updatePeerTrack('audio', micTrack);

      if (wasVideoOnBeforeScreenShare.current) {
        try {
          // Reuse the camera track we kept alive in cameraStream during sharing
          let videoTrack = cameraStream?.getVideoTracks()[0] || null;
          if (!videoTrack || videoTrack.readyState === 'ended') {
            const camStream = await navigator.mediaDevices.getUserMedia({ video: VIDEO_CONSTRAINTS, audio: false });
            videoTrack = camStream.getVideoTracks()[0];
          }
          localStreamRef.current.addTrack(videoTrack);
          updatePeerTrack('video', videoTrack);

          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            localVideoRef.current.muted = true;
          }

          setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
          setScreenStream(null);
          setCameraStream(null);
          setMediaState(prev => ({ ...prev, isScreenSharing: false, isVideoOn: true }));

          socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
            meetingId,
            mediaState: { ...mediaStateRef.current, isScreenSharing: false, isVideoOn: true }
          });
        } catch (err) {
          console.error('Failed to restore camera after screen share:', err);
          updatePeerTrack('video', null);
          setScreenStream(null);
          setCameraStream(null);
          setMediaState(prev => ({ ...prev, isScreenSharing: false, isVideoOn: false }));
        }
      } else {
        updatePeerTrack('video', null);
        setScreenStream(null);
        setCameraStream(null);
        setMediaState(prev => ({ ...prev, isScreenSharing: false }));

        socketService.emit(SOCKET_EVENTS.MEDIA_STATE_CHANGE, {
          meetingId,
          mediaState: { ...mediaStateRef.current, isScreenSharing: false, isVideoOn: false }
        });
      }

      wasVideoOnBeforeScreenShare.current = false;
    } catch (err) {
      console.error('Error stopping screen share:', err);
      setError('Failed to stop screen sharing.');
    }
  }, [screenStream, cameraStream, mediaState, meetingId, updatePeerTrack, teardownAudioMixer]);

  useEffect(() => { stopScreenShareRef.current = stopScreenShare; }, [stopScreenShare]);

  // ─── Heartbeat interval ────────────────────────────────────────────────
  useEffect(() => {
    if (!isConnected || !meetingId) return;

    const interval = setInterval(() => {
      socketService.emit(SOCKET_EVENTS.PARTICIPANT_HEARTBEAT, { meetingId });
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isConnected, meetingId]);

  // ─── Socket event handlers ─────────────────────────────────────────────
  useEffect(() => {
    // Signaling rule: existing participants offer, new joiner answers
    const handleUserJoined = async (data: {
      user: { _id: string; username: string; nickname?: string; profileImage?: string };
      role: 'host' | 'co-host' | 'participant' | 'viewer';
      meetingId: string;
      shouldOffer?: boolean;
    }) => {
      console.log('User joined:', data.user.username, 'Role:', data.role, 'shouldOffer:', data.shouldOffer);

      // Only create PC and offer if server says we should (we are an existing participant)
      if (data.shouldOffer !== false) {
        const pc = createPeerConnection(data.user._id);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socketService.emit(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, {
          meetingId,
          offer,
          targetUserId: data.user._id
        });
      }

      const newParticipant: PeerConnection = {
        userId: data.user._id,
        username: data.user.username,
        nickname: data.user.nickname,
        profileImage: data.user.profileImage,
        role: data.role || 'participant',
        connection: peerConnections.current.get(data.user._id) || null,
        mediaState: { isAudioOn: false, isVideoOn: false, isScreenSharing: false },
        networkQuality: { level: 'excellent', latency: 0, packetsLost: 0, bandwidth: 0 },
        connectionState: 'connecting',
      };

      setParticipants(prev => new Map(prev).set(data.user._id, newParticipant));
      onParticipantJoined?.(newParticipant);
    };

    const handleWebRTCOffer = async (data: {
      offer: RTCSessionDescriptionInit;
      fromUserId: string;
      fromUser?: { _id: string; username: string; nickname?: string; profileImage?: string };
      role?: 'host' | 'co-host' | 'participant' | 'viewer';
    }) => {
      console.log('Received offer from:', data.fromUserId, 'Role:', data.role);

      let pc = peerConnections.current.get(data.fromUserId);

      if (!pc) {
        pc = createPeerConnection(data.fromUserId);

        if (data.fromUser) {
          setParticipants(prev => {
            const newMap = new Map(prev);
            const existing = newMap.get(data.fromUserId);
            if (!existing) {
              newMap.set(data.fromUserId, {
                userId: data.fromUser!._id,
                username: data.fromUser!.username,
                nickname: data.fromUser!.nickname,
                profileImage: data.fromUser!.profileImage,
                role: data.role || 'participant',
                connection: pc!,
                mediaState: { isAudioOn: false, isVideoOn: false, isScreenSharing: false },
                networkQuality: { level: 'excellent', latency: 0, packetsLost: 0, bandwidth: 0 },
                connectionState: 'connecting',
              });
            } else {
              newMap.set(data.fromUserId, { ...existing, connection: pc! });
            }
            return newMap;
          });
        }
      }

      try {
        await pc.setRemoteDescription(data.offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socketService.emit(SOCKET_EVENTS.MEETING_WEBRTC_ANSWER, {
          meetingId,
          answer,
          targetUserId: data.fromUserId
        });
      } catch (e) {
        console.warn('Failed to handle offer from', data.fromUserId, e);
        return;
      }

      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.fromUserId);
        if (p) { newMap.set(data.fromUserId, { ...p, connection: pc || p.connection }); }
        return newMap;
      });
    };

    const handleWebRTCAnswer = async (data: { answer: RTCSessionDescriptionInit; fromUserId: string }) => {
      const peerId = data.fromUserId;
      const pc = peerConnections.current.get(peerId);
      if (!pc) return;

      if (pc.signalingState === 'closed') {
        clearNegotiationLocks(peerId);
        return;
      }

      try {
        await pc.setRemoteDescription(data.answer);
      } catch (e) {
        console.warn('setRemoteDescription failed in answer handler:', e);
        clearNegotiationLocks(peerId);
        return;
      }

      awaitingAnswerRef.current.delete(peerId);
      const timer = answerTimeoutRef.current.get(peerId);
      if (timer) { clearTimeout(timer); answerTimeoutRef.current.delete(peerId); }

      if (pendingNegotiationRef.current.has(peerId)) {
        pendingNegotiationRef.current.delete(peerId);
        void renegotiate(pc, peerId);
      }
    };

    const handleICECandidate = async (data: { candidate: RTCIceCandidateInit; fromUserId: string }) => {
      const pc = peerConnections.current.get(data.fromUserId);
      if (pc) { await pc.addIceCandidate(data.candidate); }
    };

    const handleUserLeft = (data: { userId: string }) => {
      console.log('User left:', data.userId);
      clearNegotiationLocks(data.userId);
      const pc = peerConnections.current.get(data.userId);
      if (pc) { pc.close(); peerConnections.current.delete(data.userId); }
      setParticipants(prev => { const newMap = new Map(prev); newMap.delete(data.userId); return newMap; });
      onParticipantLeft?.(data.userId);
    };

    // Media state updates from other participants
    const handleVideoChanged = (data: { userId: string; isVideoOn: boolean }) => {
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.userId);
        if (p) { newMap.set(data.userId, { ...p, mediaState: { ...p.mediaState, isVideoOn: data.isVideoOn } }); }
        return newMap;
      });
    };

    const handleAudioChanged = (data: { userId: string; isAudioOn: boolean }) => {
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.userId);
        if (p) { newMap.set(data.userId, { ...p, mediaState: { ...p.mediaState, isAudioOn: data.isAudioOn } }); }
        return newMap;
      });
    };

    const handleScreenShareStarted = (data: { userId: string }) => {
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.userId);
        if (p) { newMap.set(data.userId, { ...p, mediaState: { ...p.mediaState, isScreenSharing: true } }); }
        return newMap;
      });
    };

    const handleScreenShareEnded = (data: { userId: string }) => {
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.userId);
        if (p) { newMap.set(data.userId, { ...p, mediaState: { ...p.mediaState, isScreenSharing: false } }); }
        return newMap;
      });
    };

    // Participant connection state changes from server
    const handleConnectionState = (data: { userId: string; connectionState: ConnectionState }) => {
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.userId);
        if (p) { newMap.set(data.userId, { ...p, connectionState: data.connectionState }); }
        return newMap;
      });
    };

    // Role updates
    const handleParticipantUpdated = (data: { userId: string; role?: string }) => {
      setParticipants(prev => {
        const newMap = new Map(prev);
        const p = newMap.get(data.userId);
        if (p && data.role) {
          newMap.set(data.userId, { ...p, role: data.role as PeerConnection['role'] });
        }
        return newMap;
      });
    };

    const handleSocketError = (err: unknown) => {
      console.error('WebRTC Socket Error:', err);
      const errorMessage = typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);

      if (errorMessage.includes('not found') || errorMessage.includes('failed to join')) {
        setError(errorMessage || 'Meeting not found');
        setJoinFailed(true);
        setIsConnected(false);
      }
    };

    // Backend confirmation — full state with normalized participants
    const handleMeetingState = (data: {
      meetingId: string;
      role: string;
      participants: WireParticipant[];
      hostId: string;
      meetingType?: string;
      shouldOffer?: boolean;
    }) => {
      console.log('Meeting joined — backend confirmation, existing participants:', data.participants?.length || 0);
      setIsConnected(true);

      if (data.participants && data.participants.length > 0) {
        setParticipants(prev => {
          const newMap = new Map(prev);
          for (const wp of data.participants) {
            const id = wp.userId || wp._id || '';
            if (!id) continue;
            const existing = newMap.get(id);
            if (!existing) {
              newMap.set(id, wireToPeer(wp));
            } else {
              // Merge server state into existing, preserve connection/stream
              const merged = wireToPeer(wp);
              newMap.set(id, {
                ...merged,
                connection: existing.connection,
                stream: existing.stream,
              });
            }
          }
          return newMap;
        });
      }
    };

    // Register all listeners
    socketService.on(SOCKET_EVENTS.PARTICIPANT_JOINED, handleUserJoined);
    socketService.on(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, handleWebRTCOffer);
    socketService.on(SOCKET_EVENTS.MEETING_WEBRTC_ANSWER, handleWebRTCAnswer);
    socketService.on(SOCKET_EVENTS.MEETING_WEBRTC_ICE_CANDIDATE, handleICECandidate);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_LEFT, handleUserLeft);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_VIDEO_CHANGED, handleVideoChanged);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_AUDIO_CHANGED, handleAudioChanged);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_STARTED, handleScreenShareStarted);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_ENDED, handleScreenShareEnded);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_CONNECTION_STATE, handleConnectionState);
    socketService.on(SOCKET_EVENTS.PARTICIPANT_UPDATED, handleParticipantUpdated);
    socketService.on('error', handleSocketError);
    socketService.on(SOCKET_EVENTS.MEETING_STATE, handleMeetingState);

    return () => {
      socketService.off(SOCKET_EVENTS.PARTICIPANT_JOINED, handleUserJoined);
      socketService.off(SOCKET_EVENTS.MEETING_WEBRTC_OFFER, handleWebRTCOffer);
      socketService.off(SOCKET_EVENTS.MEETING_WEBRTC_ANSWER, handleWebRTCAnswer);
      socketService.off(SOCKET_EVENTS.MEETING_WEBRTC_ICE_CANDIDATE, handleICECandidate);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_LEFT, handleUserLeft);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_VIDEO_CHANGED, handleVideoChanged);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_AUDIO_CHANGED, handleAudioChanged);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_STARTED, handleScreenShareStarted);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_SCREEN_SHARE_ENDED, handleScreenShareEnded);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_CONNECTION_STATE, handleConnectionState);
      socketService.off(SOCKET_EVENTS.PARTICIPANT_UPDATED, handleParticipantUpdated);
      socketService.off('error', handleSocketError);
      socketService.off(SOCKET_EVENTS.MEETING_STATE, handleMeetingState);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createPeerConnection, renegotiate, clearNegotiationLocks, meetingId]);

  // ─── Cleanup on unmount ────────────────────────────────────────────────
  useEffect(() => {
    const currentPCs = peerConnections.current;
    return () => {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      teardownAudioMixer();
      stopLocalVoiceMonitor();
      currentPCs.forEach((pc, peerId) => { clearNegotiationLocks(peerId); pc.close(); });
      currentPCs.clear();
      if (!hasLeftRef.current) {
        socketService.emit(SOCKET_EVENTS.LEAVE_MEETING, { meetingId });
      }
    };
  }, [meetingId, clearNegotiationLocks, teardownAudioMixer, stopLocalVoiceMonitor]);

  // ─── Network quality monitoring ────────────────────────────────────────
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      peerConnections.current.forEach(async (pc, userId) => {
        try {
          const stats = await pc.getStats();
          let quality: NetworkQuality['level'] = 'excellent';
          let latency = 0;
          let packetsLost = 0;
          let bandwidth = 0;

          stats.forEach(report => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded') {
              latency = report.currentRoundTripTime * 1000 || 0;
            }
            if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
              packetsLost = report.packetsLost || 0;
              bandwidth = report.bytesReceived || 0;
            }
          });

          if (latency > 300 || packetsLost > 50) quality = 'poor';
          else if (latency > 150 || packetsLost > 20) quality = 'fair';
          else if (latency > 50 || packetsLost > 5) quality = 'good';

          const networkQuality: NetworkQuality = {
            level: quality,
            latency: Math.round(latency),
            packetsLost,
            bandwidth: Math.round(bandwidth / 1000)
          };

          setParticipants(prev => {
            const newMap = new Map(prev);
            const participant = newMap.get(userId);
            if (participant) { newMap.set(userId, { ...participant, networkQuality }); }
            return newMap;
          });

          onNetworkQualityChanged?.(userId, networkQuality);
        } catch (err) {
          console.error('Error getting connection stats:', err);
        }
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [isConnected, onNetworkQualityChanged]);

  // ─── signalLeave ───────────────────────────────────────────────────────
  const signalLeave = useCallback((endMeeting: boolean) => {
    if (hasLeftRef.current) return;
    hasLeftRef.current = true;
    socketService.emit(
      endMeeting ? SOCKET_EVENTS.END_MEETING : SOCKET_EVENTS.LEAVE_MEETING,
      { meetingId }
    );
  }, [meetingId]);

  return useMemo(() => ({
    participants,
    localStream,
    screenStream,
    cameraStream,
    mediaState,
    isConnected,
    isLocalSpeaking,
    error,
    localVideoRef,
    initializeMedia,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    stopScreenShare,
    signalLeave,
    setParticipants,
    setMediaState
  }), [
    participants, localStream, screenStream, cameraStream, mediaState,
    isConnected, isLocalSpeaking, error, localVideoRef, initializeMedia, toggleAudio,
    toggleVideo, toggleScreenShare, stopScreenShare, signalLeave,
    setParticipants, setMediaState
  ]);
};
