import { useMemo, useState, useEffect, useRef } from 'react';
import { User } from '../../../../types';
import { PeerConnection } from '../../../../hooks/useWebRTC';
import { Participant, WebRTCHandle } from '../types';
import {
  TileSortInput,
  buildSortSignature,
  sortTileInputs,
  getTilePriority,
} from '../utils/tilePriority';

// ── Speaker debounce ─────────────────────────────────────────
// 450ms prevents tile reordering during brief pauses / background noise.
const SPEAKER_DEBOUNCE_MS = 450;

// ── Types ────────────────────────────────────────────────────

/**
 * A unified, priority-sorted tile entry for MeetingStage.
 * Merges local + remote into one consistent list.
 */
export interface SortedTile {
  /** Stable key for React reconciliation and Framer Motion layoutId */
  id: string;
  /** Whether this tile represents the local user */
  isLocal: boolean;
  /** Raw PeerConnection for remote peers; undefined for local */
  peer?: PeerConnection;
  /** Normalised Participant data — includes visual state (mic/video/network) */
  participant: Participant;
  /** Computed priority score (lower = first) */
  priority: number;
}

interface UseMeetingDerivedStateProps {
  user: User | null;
  isUserHost: boolean;
  userRole: 'host' | 'co-host' | 'participant' | 'viewer';
  webRTC: WebRTCHandle;
  /** Max remote tiles for backward-compat panels */
  remoteCap: number;
  /** Currently pinned user id — null if nothing is pinned */
  pinnedUserId: string | null;
}

/**
 * Derives all meeting participant state from raw WebRTC data.
 *
 * Two-phase sort design:
 *   1. sortSignature   — cheap string; changes ONLY on sort-relevant events
 *                        (role, screenSharing, pin, speaker, join/leave)
 *   2. sortedIds       — sorted ID array; depends on sortSignature
 *                        Does NOT recompute when mic/video/network changes.
 *   3. tileDataById    — full visual data map; updates on all changes
 *   4. sortedTiles     — combines sorted order with fresh visual data
 *
 * Framer Motion sees tiles in the same positions when only badges change
 * → no position animations fire on mic toggles.
 */
export const useMeetingDerivedState = ({
  user,
  isUserHost,
  userRole,
  webRTC,
  remoteCap,
  pinnedUserId,
}: UseMeetingDerivedStateProps) => {
  const localId = user?.id ?? 'local';

  // ── Raw peer list ──────────────────────────────────────────
  const participantsArray = useMemo(
    () => Array.from(webRTC.participants.values()),
    [webRTC.participants],
  );

  // ── Debounced active speaker ───────────────────────────────
  const [stableSpeakerId, setStableSpeakerId] = useState<string | null>(null);
  const speakerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const rawSpeaker =
      participantsArray.find((p: PeerConnection) => p.isSpeaking)?.userId ?? null;

    if (speakerTimer.current) clearTimeout(speakerTimer.current);
    speakerTimer.current = setTimeout(
      () => setStableSpeakerId(rawSpeaker),
      SPEAKER_DEBOUNCE_MS,
    );
    return () => {
      if (speakerTimer.current) clearTimeout(speakerTimer.current);
    };
  }, [participantsArray]);

  // ── Phase 1: Sort signature ────────────────────────────────
  // String built from ONLY sort-relevant fields (role, screenSharing, IDs).
  // Excludes: mic, video, network — so those changes don't trigger re-sort.
  //
  // Key insight: useMemo deps are compared with Object.is().
  // For strings, Object.is() compares by VALUE not reference.
  // So if only mic changes, sortSignature produces the same string value
  // → sortedIds (below) sees no dependency change → no re-sort.
  const sortSignature = useMemo(() => {
    const sortInputs: TileSortInput[] = [
      { id: localId, isLocal: true, role: userRole, isScreenSharing: webRTC.mediaState.isScreenSharing },
      ...participantsArray.map((p: PeerConnection) => ({
        id: p.userId,
        isLocal: false,
        role: p.role,
        isScreenSharing: p.mediaState?.isScreenSharing ?? false,
      })),
    ];
    return buildSortSignature(sortInputs, pinnedUserId, stableSpeakerId);
  }, [
    localId,
    userRole,
    webRTC.mediaState.isScreenSharing,
    participantsArray,
    pinnedUserId,
    stableSpeakerId,
  ]);

  // ── Phase 2: Sorted IDs ────────────────────────────────────
  // Only reruns when sortSignature's STRING VALUE changes.
  // Stable tie-break by userId ensures no spontaneous swaps.
  const sortedIds = useMemo(() => {
    const sortInputs: TileSortInput[] = [
      { id: localId, isLocal: true, role: userRole, isScreenSharing: webRTC.mediaState.isScreenSharing },
      ...participantsArray.map((p: PeerConnection) => ({
        id: p.userId,
        isLocal: false,
        role: p.role,
        isScreenSharing: p.mediaState?.isScreenSharing ?? false,
      })),
    ];
    return sortTileInputs(sortInputs, pinnedUserId, stableSpeakerId, localId).map(t => t.id);
  }, [sortSignature]); // eslint-disable-line react-hooks/exhaustive-deps
  // ^ Intentionally depends only on sortSignature, not the raw arrays.
  //   The raw arrays are baked into sortSignature's value; adding them
  //   directly would rerun on every mic toggle.

  // ── Phase 3: Local participant visual data ─────────────────
  const localParticipant: Participant = useMemo(
    () => ({
      id: localId,
      name: user?.nickname ?? user?.username ?? 'You',
      username: user?.username ?? user?.nickname ?? 'You',
      avatar: user?.avatar ?? (user as Record<string, unknown>)?.profileImage as string | undefined,
      isHost: isUserHost,
      role: userRole,
      hasVideo: webRTC.mediaState.isVideoOn || !!webRTC.cameraStream,
      isMuted: !webRTC.mediaState.isAudioOn,
      isScreenSharing: webRTC.mediaState.isScreenSharing,
      isLocal: true,
      isPinned: localId === pinnedUserId,
      isSpeaking: !!webRTC.isLocalSpeaking,
    }),
    [user, localId, isUserHost, userRole, webRTC.mediaState, webRTC.cameraStream, webRTC.isLocalSpeaking, pinnedUserId],
  );

  // ── Phase 3b: Tile data map (full visual state) ────────────
  // Updates on all changes including mic/video/network (for badges, rings).
  const tileDataById = useMemo(() => {
    const map = new Map<string, SortedTile>();

    map.set(localId, {
      id: localId,
      isLocal: true,
      participant: localParticipant,
      priority: getTilePriority(
        { id: localId, isLocal: true, role: userRole, isScreenSharing: webRTC.mediaState.isScreenSharing },
        pinnedUserId,
        stableSpeakerId,
        localId,
      ),
    });

    participantsArray.forEach((p: PeerConnection) => {
      map.set(p.userId, {
        id: p.userId,
        isLocal: false,
        peer: p,
        participant: {
          id: p.userId,
          name: p.nickname ?? p.username,
          username: p.username,
          avatar: p.profileImage,
          role: p.role,
          isHost: p.role === 'host',
          hasVideo: p.mediaState?.isVideoOn ?? false,
          isMuted: !(p.mediaState?.isAudioOn ?? false),
          isScreenSharing: p.mediaState?.isScreenSharing ?? false,
          isSpeaking: p.isSpeaking,
          connectionQuality: p.networkQuality?.level as Participant['connectionQuality'],
          isMobile: false,
          isPinned: p.userId === pinnedUserId,
        },
        priority: getTilePriority(
          { id: p.userId, isLocal: false, role: p.role, isScreenSharing: p.mediaState?.isScreenSharing ?? false },
          pinnedUserId,
          stableSpeakerId,
          localId,
        ),
      });
    });

    return map;
  }, [localId, localParticipant, participantsArray, userRole, webRTC.mediaState, pinnedUserId, stableSpeakerId]);

  // ── Phase 4: Final sorted tiles ────────────────────────────
  // Order from sortedIds (stable), data from tileDataById (fresh).
  // When only mic changes: sortedIds unchanged → same order → no Framer Motion animation.
  // When speaker/pin/share changes: sortedIds updates → Framer Motion animates reorder.
  const sortedTiles = useMemo(
    () =>
      sortedIds
        .map(id => tileDataById.get(id))
        .filter((t): t is SortedTile => t !== undefined),
    [sortedIds, tileDataById],
  );

  // ── allParticipants ────────────────────────────────────────
  // Derived from sortedTiles so the ParticipantsPanel displays
  // participants in the same priority order as the video grid.
  // Within the panel, they are further grouped by role.
  const allParticipants: Participant[] = useMemo(
    () => sortedTiles.map(t => t.participant),
    [sortedTiles],
  );

  // ── Screen share hero ──────────────────────────────────────
  // Pinned rule:
  //   - If pinned user IS screen sharing → they become hero (takes precedence)
  //   - If pinned user is NOT sharing → they stay first in grid/strip but
  //     do NOT override the hero (screen sharer is always hero)
  const screenSharingParticipant = useMemo(() => {
    // Pinned sharer wins
    if (pinnedUserId) {
      const pinnedPeer = participantsArray.find(
        (p: PeerConnection) => p.userId === pinnedUserId && p.mediaState?.isScreenSharing,
      );
      if (pinnedPeer) return pinnedPeer;
    }
    // Otherwise first sharer in sorted order
    return participantsArray.find((p: PeerConnection) => p.mediaState?.isScreenSharing) ?? null;
  }, [participantsArray, pinnedUserId]);

  // ── Live (non-debounced) speaker for visual ring only ─────
  const speakingParticipant = useMemo(
    () => participantsArray.find((p: PeerConnection) => p.isSpeaking) ?? null,
    [participantsArray],
  );

  // ── Backward-compat ────────────────────────────────────────
  const mainParticipants = useMemo(
    () => participantsArray.slice(0, remoteCap),
    [participantsArray, remoteCap],
  );

  const overflowCount = useMemo(
    () => Math.max(0, sortedTiles.length - (remoteCap + 1)),
    [sortedTiles.length, remoteCap],
  );

  return {
    // Primary outputs
    sortedTiles,
    allParticipants,
    stableSpeakerId,
    // Backward-compat
    participantsArray,
    localParticipant,
    screenSharingParticipant,
    speakingParticipant,
    mainParticipants,
    overflowCount,
  };
};
