// src/components/meeting/MeetingRoom/components/ScreenShareVideo.tsx
import React, { useEffect, useRef } from 'react';
import { FaDesktop } from 'react-icons/fa';

interface ScreenShareVideoProps {
  stream?: MediaStream | null;
  t: (key: string) => string;
}

export const ScreenShareVideo: React.FC<ScreenShareVideoProps> = React.memo(({ t, stream }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const videoElement = videoRef.current;
    if (!videoElement) return;

    if (stream) {
      videoElement.srcObject = stream;
      videoElement.play().catch(err => console.log('Screen share video play failed:', err));
    }
  }, [stream]);

  if (!stream) {
    return (
      <div className="w-full h-full flex items-center justify-center text-gray-500">
        <div className="text-center">
          <FaDesktop className="w-20 h-20 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium opacity-50">{t('meeting.startingScreenShare') || 'Starting screen share...'}</p>
        </div>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-contain bg-black"
    />
  );
});
