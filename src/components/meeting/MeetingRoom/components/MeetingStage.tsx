import React, { useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { UIState, WebRTCHandle } from '../types';
import { SortedTile } from '../hooks/useMeetingDerivedState';
import { useTileSize } from '../hooks/useTileSize';
import { ScreenShareVideo } from './ScreenShareVideo';
import { ParticipantVideo } from './ParticipantVideo';
import { FullscreenButton } from './FullscreenButton';
import Icon from '../../../ui/Icon';

// Gap between tiles in pixels (must match the inline gap on the grid container).
const GRID_GAP_PX = 12;

// ── Animation presets ────────────────────────────────────────
const TILE_SPRING = { type: 'spring', stiffness: 380, damping: 38, mass: 0.8 } as const;

function tileVariants(reduced: boolean) {
  return {
    initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 },
    animate: reduced
      ? { opacity: 1, transition: { duration: 0.12 } }
      : { opacity: 1, scale: 1, transition: { ...TILE_SPRING } },
    exit: reduced
      ? { opacity: 0, transition: { duration: 0.08 } }
      : { opacity: 0, scale: 0.88, transition: { duration: 0.15 } },
  };
}

// ── Types ─────────────────────────────────────────────────────
interface MeetingStageProps {
  webRTC: WebRTCHandle;
  sortedTiles: SortedTile[];
  tileCap: number;
  /** Number of columns in the visible "page" of the grid */
  gridColCount: number;
  /** Number of rows in the visible "page" of the grid */
  visibleRows: number;
  showParticipantStrip: boolean;
  pinnedUserId: string | null;
  onPin: (userId: string) => void;
  t: (key: string) => string;
  setUiState: React.Dispatch<React.SetStateAction<UIState>>;
}

// ── Helpers ────────────────────────────────────────────────────

/** Stream to render inside a tile. */
function getTileStream(tile: SortedTile, webRTC: WebRTCHandle): MediaStream | null | undefined {
  if (tile.isLocal) return webRTC.cameraStream ?? webRTC.localStream;
  return tile.peer?.stream;
}

/** Screen share stream for a tile that is screen sharing. */
function getScreenShareStream(tile: SortedTile, webRTC: WebRTCHandle): MediaStream | null | undefined {
  if (tile.isLocal) return webRTC.screenStream;
  return tile.peer?.stream ?? null;
}

/** Find the tile that is screen sharing. */
function findScreenShareTile(sortedTiles: SortedTile[], webRTC: WebRTCHandle): SortedTile | null {
  if (webRTC.mediaState.isScreenSharing) {
    return sortedTiles.find(t => t.isLocal) ?? null;
  }
  return sortedTiles.find(t => t.participant.isScreenSharing) ?? null;
}

// ── MeetingStage ──────────────────────────────────────────────
export const MeetingStage: React.FC<MeetingStageProps> = ({
  webRTC,
  sortedTiles,
  tileCap,
  gridColCount,
  visibleRows,
  showParticipantStrip: _showParticipantStrip,
  pinnedUserId: _pinnedUserId,
  onPin,
  t,
  setUiState,
}) => {
  const reduced = useReducedMotion() ?? false;
  const TV = tileVariants(reduced);

  const screenShareTile = findScreenShareTile(sortedTiles, webRTC);
  const isScreenShareActive = screenShareTile !== null;

  const effectiveCols = gridColCount;

  const overflowCount = Math.max(0, sortedTiles.length - tileCap);

  // Grid container ref + computed square tile size.
  const gridContainerRef = useRef<HTMLDivElement>(null);
  const tileSize = useTileSize(gridContainerRef, effectiveCols, visibleRows, GRID_GAP_PX);

  return (
    <div className="meeting-stage flex-1 h-full min-w-0 flex flex-col p-2 sm:p-3 md:p-4 relative">
      {/* ── Screen share hero — full-width 16:9 above the participant grid ── */}
      <AnimatePresence initial={false}>
        {isScreenShareActive && screenShareTile && (
          <motion.div
            key={`screenshare-${screenShareTile.id}`}
            layout={!reduced}
            variants={TV}
            initial="initial"
            animate="animate"
            exit="exit"
            className="video-tile relative group rounded-3xl overflow-hidden bg-black border border-[var(--meeting-border)] shadow-2xl mb-3 flex-shrink-0"
            style={{ width: '100%', aspectRatio: '16 / 9', maxHeight: '65vh' }}
          >
            <ScreenShareVideo stream={getScreenShareStream(screenShareTile, webRTC)} t={t} />

            {/* Who is sharing label */}
            <div className="absolute top-4 left-4 bg-black/50 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-white/20 flex items-center gap-2 text-white text-sm z-10">
              <Icon name="desktop" className="w-4 h-4 text-green-400" />
              <span>
                {screenShareTile.isLocal
                  ? t('common.you') || 'You'
                  : screenShareTile.participant.name ?? screenShareTile.participant.username ?? 'User'}
                {' '}
                <span className="text-white/60">
                  {t('meeting.sharingScreen') || 'is sharing'}
                </span>
              </span>
            </div>

            <FullscreenButton />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Participant tiles grid ── */}
      <div
        ref={gridContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255,255,255,0.15) transparent',
        }}
      >
        <div
          className="grid min-h-full"
          style={{
            gap: `${GRID_GAP_PX}px`,
            gridTemplateColumns: `repeat(${effectiveCols}, ${tileSize || 0}px)`,
            gridAutoRows: `${tileSize || 0}px`,
            placeContent: 'safe center',
            visibility: tileSize > 0 ? 'visible' : 'hidden',
          }}
        >
          <AnimatePresence initial={false}>
            {/* Normal participant tiles */}
            {sortedTiles
              .filter(tile => {
                if (!tile.isLocal && tile.participant.isScreenSharing) return false;
                return true;
              })
              .map(tile => (
              <motion.div
                key={tile.id}
                layoutId={reduced ? undefined : tile.id}
                layout={!reduced}
                variants={TV}
                initial="initial"
                animate="animate"
                exit="exit"
                className="video-tile relative group"
                style={{ width: `${tileSize}px`, height: `${tileSize}px` }}
              >
                <ParticipantVideo
                  participant={tile.participant}
                  stream={getTileStream(tile, webRTC)}
                  isLocal={tile.isLocal}
                  onPin={onPin}
                  t={t}
                />
                <FullscreenButton />
              </motion.div>
            ))
            }
          </AnimatePresence>
        </div>
      </div>

      {/* Overflow scroll hint */}
      {overflowCount > 0 && (
        <motion.button
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          onClick={() => setUiState(prev => ({ ...prev, showParticipants: true }))}
          className="absolute bottom-4 right-4 bg-black/50 border border-white/15 rounded-full px-5 py-2.5 text-sm text-white hover:bg-black/70 transition-all shadow-lg backdrop-blur-sm"
        >
          +{overflowCount} {t('meeting.moreParticipants') || 'more'}
        </motion.button>
      )}
    </div>
  );
};
