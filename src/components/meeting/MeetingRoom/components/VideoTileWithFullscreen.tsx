import React from 'react';
import { Participant } from '../types';
import { ParticipantVideo } from './ParticipantVideo';
import { FullscreenButton } from './FullscreenButton';

interface VideoTileWithFullscreenProps {
  participant: Participant;
  stream?: MediaStream | null;
  isLocal?: boolean;
  isSmall?: boolean;
  t: (key: string) => string;
}

export const VideoTileWithFullscreen: React.FC<VideoTileWithFullscreenProps> = React.memo(({ t, participant, stream, isLocal = false, isSmall = false }) => {
  return (
    <div
      className={`video-tile relative group flex-shrink-0 ${isSmall ? 'w-32 h-20' : ''}`}
    >
      <ParticipantVideo
        participant={participant}
        stream={stream}
        isLocal={isLocal}
        isSmall={isSmall}
        t={t}
      />
      <FullscreenButton />
    </div>
  );
});
