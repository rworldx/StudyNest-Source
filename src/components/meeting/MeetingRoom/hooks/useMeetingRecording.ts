import { useState, useRef, useCallback, useEffect } from 'react';
import { PeerConnection } from '../../../../hooks/useWebRTC';

interface UseMeetingRecordingProps {
  requireVerified: (action: string) => boolean;
  /** Live participants map — needed to capture remote audio in recordings */
  participants: Map<string, PeerConnection>;
  /** Local mic stream — so recording includes our own voice */
  localStream: MediaStream | null;
}

/**
 * Meeting recording hook.
 *
 * Records screen video + ALL participant audio (local mic + every remote peer).
 * Uses Web Audio API (AudioContext + createMediaStreamDestination) to mix
 * all audio sources into a single track fed to MediaRecorder.
 *
 * Output: MP4 (if supported) or WebM with Opus audio.
 * Auto-downloads on stop.
 */
export const useMeetingRecording = ({
  requireVerified,
  participants,
  localStream,
}: UseMeetingRecordingProps) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourcesRef = useRef<Map<string, MediaStreamAudioSourceNode>>(new Map());
  const destinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // ── Audio mixer: combine all participant audio + local mic ──────────
  const createMixedAudioStream = useCallback((): MediaStream | null => {
    try {
      const ctx = new AudioContext({ sampleRate: 48000 });
      audioContextRef.current = ctx;
      const destination = ctx.createMediaStreamDestination();
      destinationRef.current = destination;

      // 1. Local mic audio
      const localAudioTrack = localStream?.getAudioTracks()[0];
      if (localAudioTrack) {
        const localSource = ctx.createMediaStreamSource(
          new MediaStream([localAudioTrack])
        );
        localSource.connect(destination);
        audioSourcesRef.current.set('local', localSource);
      }

      // 2. All remote participant audio
      participants.forEach((peer, peerId) => {
        if (!peer.stream) return;
        const audioTracks = peer.stream.getAudioTracks();
        if (audioTracks.length === 0) return;

        const source = ctx.createMediaStreamSource(
          new MediaStream([audioTracks[0]])
        );
        source.connect(destination);
        audioSourcesRef.current.set(peerId, source);
      });

      return destination.stream;
    } catch (err) {
      console.error('Failed to create audio mix:', err);
      return null;
    }
  }, [localStream, participants]);

  // ── Clean up audio context and sources ─────────────────────────────
  const cleanupAudioMixer = useCallback(() => {
    audioSourcesRef.current.forEach(source => {
      try { source.disconnect(); } catch { /* already disconnected */ }
    });
    audioSourcesRef.current.clear();
    destinationRef.current = null;

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
    }
    audioContextRef.current = null;
  }, []);

  // ── Keep audio sources in sync while recording ─────────────────────
  // When participants join/leave mid-recording, connect/disconnect their audio.
  useEffect(() => {
    if (!isRecording || !audioContextRef.current || !destinationRef.current) return;

    const ctx = audioContextRef.current;
    const destination = destinationRef.current;
    const currentSources = audioSourcesRef.current;

    // Add new participants
    participants.forEach((peer, peerId) => {
      if (currentSources.has(peerId)) return;
      if (!peer.stream) return;
      const audioTracks = peer.stream.getAudioTracks();
      if (audioTracks.length === 0) return;

      try {
        const source = ctx.createMediaStreamSource(
          new MediaStream([audioTracks[0]])
        );
        source.connect(destination);
        currentSources.set(peerId, source);
      } catch { /* context might be closing */ }
    });

    // Remove departed participants
    currentSources.forEach((source, id) => {
      if (id === 'local') return; // keep local mic
      if (!participants.has(id)) {
        try { source.disconnect(); } catch { /* ok */ }
        currentSources.delete(id);
      }
    });
  }, [isRecording, participants]);

  // ── Update local mic source if it changes mid-recording ────────────
  useEffect(() => {
    if (!isRecording || !audioContextRef.current || !destinationRef.current) return;

    const ctx = audioContextRef.current;
    const destination = destinationRef.current;
    const localAudioTrack = localStream?.getAudioTracks()[0];

    // Disconnect old local source
    const oldSource = audioSourcesRef.current.get('local');
    if (oldSource) {
      try { oldSource.disconnect(); } catch { /* ok */ }
      audioSourcesRef.current.delete('local');
    }

    // Connect new local source
    if (localAudioTrack) {
      try {
        const source = ctx.createMediaStreamSource(
          new MediaStream([localAudioTrack])
        );
        source.connect(destination);
        audioSourcesRef.current.set('local', source);
      } catch { /* context might be closing */ }
    }
  }, [isRecording, localStream]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;

      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      setIsRecording(false);
      setRecordingTime(0);
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (isRecording) return;
    if (!requireVerified('startRecording')) return;

    try {
      // 1. Capture screen video (+ optional system audio)
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true, // system/tab audio if browser supports it
      });
      screenStreamRef.current = screenStream;

      // 2. Create mixed audio: local mic + ALL remote participants + screen audio
      const mixedAudioStream = createMixedAudioStream();

      // Also mix in screen/tab audio if getDisplayMedia provided it
      if (audioContextRef.current && destinationRef.current) {
        const screenAudioTracks = screenStream.getAudioTracks();
        if (screenAudioTracks.length > 0) {
          try {
            const screenAudioSource = audioContextRef.current.createMediaStreamSource(
              new MediaStream([screenAudioTracks[0]])
            );
            screenAudioSource.connect(destinationRef.current);
            audioSourcesRef.current.set('screen', screenAudioSource);
          } catch { /* ok if fails */ }
        }
      }

      // 3. Build final stream: screen video + mixed audio
      const tracks: MediaStreamTrack[] = [];
      screenStream.getVideoTracks().forEach(track => tracks.push(track));

      if (mixedAudioStream) {
        mixedAudioStream.getAudioTracks().forEach(track => tracks.push(track));
      }

      const combinedStream = new MediaStream(tracks);

      // Auto-stop when user ends screen share via browser UI
      screenStream.getVideoTracks()[0].addEventListener('ended', () => {
        stopRecording();
      });

      // 4. Pick best codec
      let mimeType = 'video/webm';
      let fileExtension = 'webm';

      if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
        fileExtension = 'mp4';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
        mimeType = 'video/webm;codecs=vp9,opus';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
        mimeType = 'video/webm;codecs=vp8,opus';
      }

      // 5. Create recorder
      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 3_000_000,
        audioBitsPerSecond: 192_000,
      });

      recordedChunksRef.current = [];
      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        // Stop all screen tracks
        if (screenStreamRef.current) {
          screenStreamRef.current.getTracks().forEach(track => track.stop());
          screenStreamRef.current = null;
        }

        // Clean up audio mixer
        cleanupAudioMixer();

        // Build and download file
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.download = `StudyNest-Meeting-${timestamp}.${fileExtension}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000);

      setIsRecording(true);
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error('Failed to start recording:', err);
      cleanupAudioMixer();
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop());
        screenStreamRef.current = null;
      }
      setIsRecording(false);
    }
  }, [isRecording, requireVerified, stopRecording, createMixedAudioStream, cleanupAudioMixer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
      cleanupAudioMixer();
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, [cleanupAudioMixer]);

  const formatRecordingTime = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  return {
    isRecording,
    recordingTime,
    startRecording,
    stopRecording,
    formatRecordingTime,
  };
};
