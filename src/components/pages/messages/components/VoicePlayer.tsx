import React, { useState, useRef, useEffect, useCallback } from 'react';
import Icon from '../../../ui/Icon';
import { formatDuration } from '../utils/messageUtils';

interface VoicePlayerProps {
  url: string;
  durationMs?: number;
  isOwnMessage: boolean;
}

const SPEEDS = [1, 1.5, 2] as const;

const VoicePlayer: React.FC<VoicePlayerProps> = ({ url, durationMs, isOwnMessage }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
    setSpeed(1);

    const audio = new Audio(url);
    audio.preload = 'metadata';
    audioRef.current = audio;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };
    const handleTimeUpdate = () => {
      const duration = audio.duration || 0;
      const p = duration > 0 ? (audio.currentTime / duration) * 100 : 0;
      if (!isNaN(p)) setProgress(p);
      setCurrentTime(audio.currentTime * 1000);
    };
    const handleLoadedMetadata = () => {
      const duration = audio.duration || 0;
      const p = duration > 0 ? (audio.currentTime / duration) * 100 : 0;
      if (!isNaN(p)) setProgress(p);
      setCurrentTime(audio.currentTime * 1000);
    };
    const handleError = () => {
      setIsPlaying(false);
      console.error('Failed to load audio:', url);
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('error', handleError);
      audioRef.current = null;
    };
  }, [url]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(console.error);
    }
  };

  const cycleSpeed = useCallback(() => {
    const currentIdx = SPEEDS.indexOf(speed as typeof SPEEDS[number]);
    const nextIdx = (currentIdx + 1) % SPEEDS.length;
    const newSpeed = SPEEDS[nextIdx];
    setSpeed(newSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  }, [speed]);

  // Seek on progress bar click/drag
  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const ratio = x / rect.width;
    const duration = audioRef.current.duration || 0;
    if (duration > 0) {
      audioRef.current.currentTime = ratio * duration;
    }
  }, []);

  const totalMs = durationMs || (audioRef.current?.duration && !isNaN(audioRef.current.duration) ? audioRef.current.duration * 1000 : 0);

  return (
    <div className="flex items-center gap-2.5 py-1.5 min-w-[200px] sm:min-w-[240px]">
      {/* Play/Pause */}
      <button
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-90 shrink-0 ${
          isOwnMessage
            ? 'bg-white/20 hover:bg-white/30 text-white'
            : 'bg-brown-600 hover:bg-brown-700 text-white shadow-sm'
        }`}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} className={`h-4 w-4 ${!isPlaying ? 'ml-0.5' : ''}`} />
      </button>

      {/* Waveform / Progress */}
      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
        <div
          ref={progressBarRef}
          className={`h-1.5 rounded-full w-full overflow-hidden cursor-pointer ${isOwnMessage ? 'bg-white/20' : 'bg-brown-100 dark:bg-white/5'}`}
          onClick={handleSeek}
        >
          <div
            className={`h-full rounded-full transition-all duration-100 ${isOwnMessage ? 'bg-white' : 'bg-brown-600'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between items-center px-0.5">
          <span className={`text-[10px] font-medium ${isOwnMessage ? 'text-white/70' : 'text-brown-500 dark:text-white/40'}`}>
            {formatDuration(currentTime)}
          </span>
          {totalMs > 0 && (
            <span className={`text-[10px] font-medium opacity-60 ${isOwnMessage ? 'text-white/70' : 'text-brown-500 dark:text-white/40'}`}>
              {formatDuration(totalMs)}
            </span>
          )}
        </div>
      </div>

      {/* Speed control */}
      <button
        onClick={cycleSpeed}
        className={`shrink-0 text-[10px] font-bold w-8 h-6 rounded-full flex items-center justify-center transition-all active:scale-90 ${
          isOwnMessage
            ? 'bg-white/20 hover:bg-white/30 text-white'
            : 'bg-brown-100 dark:bg-white/10 hover:bg-brown-200 dark:hover:bg-white/15 text-brown-700 dark:text-white/70'
        } ${speed !== 1 ? (isOwnMessage ? 'ring-1 ring-white/40' : 'ring-1 ring-brown-400/40') : ''}`}
        title={`Playback speed: ${speed}x`}
      >
        {speed}x
      </button>
    </div>
  );
};

export default VoicePlayer;
