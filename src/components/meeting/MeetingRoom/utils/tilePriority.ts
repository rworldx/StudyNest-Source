/**
 * Tile Priority System
 *
 * Pure functions — no React imports — so they can be unit-tested independently.
 *
 * Priority order (lower number = shown first):
 *   0  Pinned
 *   1  Screen sharing
 *   2  Active speaker  (debounced 450ms upstream, not here)
 *   3  Me (local user)
 *   4  Host
 *   5  Co-host
 *   6  Participant
 *   7  Viewer
 *   8  Unknown / fallback
 */

export const ROLE_RANK: Readonly<Record<string, number>> = {
  host: 4,
  'co-host': 5,
  participant: 6,
  viewer: 7,
};

/** Minimal shape needed for sort calculations — excludes mic/video/network */
export interface TileSortInput {
  id: string;
  isLocal: boolean;
  role: string;
  isScreenSharing: boolean;
}

/**
 * Compute the display priority for a single tile.
 *
 * Only depends on fields that actually affect ORDER:
 *   - pinnedUserId, stableSpeakerId, isScreenSharing, role, isLocal
 *
 * Fields that do NOT affect order (and must NOT be passed here):
 *   - isAudioOn, isVideoOn, networkQuality, connectionState
 */
export function getTilePriority(
  tile: TileSortInput,
  pinnedUserId: string | null,
  stableSpeakerId: string | null,
  localUserId: string,
): number {
  if (tile.id === pinnedUserId) return 0;
  if (tile.isScreenSharing) return 1;
  if (tile.id === stableSpeakerId) return 2;
  if (tile.isLocal || tile.id === localUserId) return 3;
  return ROLE_RANK[tile.role] ?? 8;
}

/**
 * Sort an array of tile inputs by priority.
 *
 * Tie-breaker: userId lexicographic — deterministic across renders
 * so tiles with the same priority never swap positions spontaneously.
 *
 * Returns a new sorted array (does not mutate input).
 */
export function sortTileInputs(
  tiles: TileSortInput[],
  pinnedUserId: string | null,
  stableSpeakerId: string | null,
  localUserId: string,
): TileSortInput[] {
  return [...tiles].sort((a, b) => {
    const pa = getTilePriority(a, pinnedUserId, stableSpeakerId, localUserId);
    const pb = getTilePriority(b, pinnedUserId, stableSpeakerId, localUserId);
    if (pa !== pb) return pa - pb;
    // Stable tie-breaker — same priority, same position every render
    return a.id.localeCompare(b.id);
  });
}

/**
 * Minimal tile info needed by resolveHeroId.
 * Keeps the function testable without pulling in WebRTCHandle.
 */
export interface HeroCandidate {
  id: string;
  isLocal: boolean;
  isScreenSharing: boolean;
}

/**
 * Determine which tile should be the screen-share hero.
 *
 * Pin + share contract:
 *   1. Pinned user who IS sharing → always hero
 *   2. Local user sharing → hero (unless a pinned remote sharer exists)
 *   3. First remote sharer in sorted order → hero
 *   4. Pinned non-sharer → first in strip/grid, never hijacks hero
 *
 * Returns the hero's id, or null if nobody is sharing.
 */
export function resolveHeroId(
  candidates: HeroCandidate[],
  isLocalSharing: boolean,
  pinnedUserId: string | null,
): string | null {
  // 1. Pinned sharer
  if (pinnedUserId) {
    const pinnedSharer = candidates.find(c => c.id === pinnedUserId && c.isScreenSharing);
    if (pinnedSharer) return pinnedSharer.id;
  }
  // 2. Local sharer
  if (isLocalSharing) {
    const local = candidates.find(c => c.isLocal);
    if (local) return local.id;
  }
  // 3. First remote sharer (candidates are already priority-sorted)
  const remoteSharer = candidates.find(c => !c.isLocal && c.isScreenSharing);
  return remoteSharer?.id ?? null;
}

/**
 * Build a compact signature string from sort-relevant fields only.
 *
 * Intentionally excludes mic/video/network fields so the string stays
 * identical when only those change, preventing unnecessary re-sorts.
 *
 * Used as a useMemo dependency: since JS compares strings by value,
 * React's Object.is() detects "no change" correctly.
 */
export function buildSortSignature(
  tiles: TileSortInput[],
  pinnedUserId: string | null,
  stableSpeakerId: string | null,
): string {
  // Sort inputs by id so the string is deterministic regardless of insertion order
  const tileStr = [...tiles]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(t => `${t.id}|${t.role}|${t.isScreenSharing ? '1' : '0'}`)
    .join(',');
  return `${tileStr}$$pin:${pinnedUserId ?? ''}$$spk:${stableSpeakerId ?? ''}`;
}
