import { useRef, useState, useCallback, useEffect } from 'react';
import { apiService } from '../../../../services/api';
import { dataService } from '../../../../services/dataService';

const MAX_DURATION_MS = 2 * 60 * 1000; // 2 minutes

interface UseVoiceRecordingOptions {
  selectedChatId: string | undefined;
  checkRestriction: (action: string) => boolean;
  refetchMessages: () => void;
  t: (key: string) => string;
  setIsRecording: (v: boolean) => void;
}

export function useVoiceRecording({
  selectedChatId,
  checkRestriction,
  refetchMessages,
  t,
  setIsRecording,
}: UseVoiceRecordingOptions) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cancelledRef = useRef(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (autoStopTimerRef.current) clearTimeout(autoStopTimerRef.current);
      if (tickRef.current) clearInterval(tickRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);

  const cleanup = useCallback(() => {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setElapsedMs(0);
    setIsRecording(false);
  }, [setIsRecording]);

  const sendRecording = useCallback(() => {
    cancelledRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    cleanup();
  }, [cleanup]);

  const startRecording = useCallback(async () => {
    if (!checkRestriction('voiceMessages')) return;
    if (!selectedChatId) return;

    if (!window.MediaRecorder) {
      alert(t('errors.micNotSupported') || "Voice messages are not supported on this browser.");
      return;
    }

    const chatId = selectedChatId;
    cancelledRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
      });
      streamRef.current = stream;

      // Set up Web Audio analyser for waveform visualization
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      analyserRef.current = analyser;

      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      startTimeRef.current = performance.now();

      mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };

      mr.onstop = async () => {
        const durationMs = Math.round(performance.now() - startTimeRef.current);
        cleanup();

        // If cancelled, discard everything
        if (cancelledRef.current) {
          chunksRef.current = [];
          return;
        }

        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        chunksRef.current = [];

        // Don't send empty/tiny recordings (less than 500ms)
        if (durationMs < 500) return;

        const form = new FormData();
        form.append('file', blob, `voice-${Date.now()}.webm`);

        try {
          const { url } = await apiService.uploadConversationMedia(chatId, form);
          await dataService.sendMessage(chatId, url, 'voice', undefined, {
            durationMs: Math.min(durationMs, MAX_DURATION_MS),
            mime: blob.type,
          });
          refetchMessages();
        } catch (err) {
          console.error("Failed to upload voice message", err);
          alert(t('errors.uploadFailed') || "Failed to upload voice message");
        }
      };

      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
      setElapsedMs(0);

      // Elapsed timer
      tickRef.current = setInterval(() => {
        setElapsedMs(Math.round(performance.now() - startTimeRef.current));
      }, 100);

      // Auto-stop after 2 minutes (sends, not cancels)
      autoStopTimerRef.current = setTimeout(() => {
        autoStopTimerRef.current = null;
        sendRecording();
      }, MAX_DURATION_MS);

    } catch (err) {
      console.error("Microphone access denied", err);
      alert(t('errors.micDenied') || "Microphone access denied");
    }
  }, [selectedChatId, checkRestriction, t, setIsRecording, cleanup, refetchMessages, sendRecording]);

  return {
    startRecording,
    sendRecording,
    cancelRecording,
    analyserRef,
    elapsedMs,
  };
}
