/**
 * Meeting Layout Policy — single source of truth.
 *
 * Every responsive decision about the meeting UI lives here:
 *   - Viewport tier (mobile / tablet / desktop)
 *   - Tile cap (how many video tiles to show before scrolling)
 *   - Grid columns (CSS class for the grid)
 *   - Strip tile count (tiles visible in screen-share strip)
 *   - Sidebar mode (overlay vs inline)
 *   - Screen-share strip visibility
 *
 * Components import this hook and read decisions.
 * They do NOT call useMediaQuery themselves.
 *
 * Breakpoints (documented, not magic):
 *   MOBILE:  < 640px   (Tailwind sm)
 *   TABLET:  640–767px (sm to md)
 *   DESKTOP: ≥ 768px   (Tailwind md)
 *   WIDE:    ≥ 1024px  (Tailwind lg)
 *
 * CSS breakpoints in meeting-room.css and SidebarShell must align
 * with these exact values. Search for "POLICY_BREAKPOINT" to find them.
 */

import { useMediaQuery } from '../../../../hooks/useMediaQuery';

// ── Breakpoints (POLICY_BREAKPOINT) ──────────────────────────
// Aligned with Tailwind: sm=640, md=768, lg=1024.
// If you change these, also update:
//   - SidebarShell.tsx CSS classes (md: prefix) — search POLICY_BREAKPOINT
//   - meeting-room.css .meeting-sidebar @media queries — search POLICY_BREAKPOINT
//   - globals.css --meeting-header-h @media queries
const BP_TABLET  = '(min-width: 640px)';   // POLICY_BREAKPOINT:TABLET
const BP_DESKTOP = '(min-width: 768px)';   // POLICY_BREAKPOINT:DESKTOP
const BP_WIDE    = '(min-width: 1024px)';  // POLICY_BREAKPOINT:WIDE

// ── Tile caps ────────────────────────────────────────────────
// Max tiles visible in the grid "above the fold" before scrolling.
// Local tile counts as 1. 8 is the product-level maximum on wide screens.
const TILE_CAP = {
  mobile:  4,   // 2×2
  tablet:  6,   // 2×3
  desktop: 8,   // 4×2
} as const;

// ── Strip tile count ─────────────────────────────────────────
// Number of tiles visible (without scrolling) in the horizontal strip
// beneath the screen-share hero. Always 3 regardless of viewport.
const STRIP_TILE_CAP = 3;

// ── Grid shape (cols × rows) for square tile layout ──────────
// Returns the optimal cols × rows to display `visible` tiles in
// the current viewport tier, optimised for square cards.
//
// Mobile maxes at 2 cols (per product spec), tablet at 3, desktop at 4.
// Rows derive from cols so the grid is as tight as possible (no empty rows).
function getGridShape(visible: number, tier: ViewportTier): { cols: number; rows: number } {
  const v = Math.max(1, visible);
  if (tier === 'mobile') {
    if (v <= 1) return { cols: 1, rows: 1 };
    if (v <= 2) return { cols: 2, rows: 1 };
    if (v <= 4) return { cols: 2, rows: 2 };
    // overflow scrolls — keep 2×2 visible "page"
    return { cols: 2, rows: 2 };
  }
  if (tier === 'tablet') {
    if (v <= 1) return { cols: 1, rows: 1 };
    if (v <= 2) return { cols: 2, rows: 1 };
    if (v <= 3) return { cols: 3, rows: 1 };
    if (v <= 4) return { cols: 2, rows: 2 };
    if (v <= 6) return { cols: 3, rows: 2 };
    return { cols: 3, rows: 2 };
  }
  // desktop
  if (v <= 1) return { cols: 1, rows: 1 };
  if (v <= 2) return { cols: 2, rows: 1 };
  if (v <= 3) return { cols: 3, rows: 1 };
  if (v <= 4) return { cols: 2, rows: 2 };
  if (v <= 6) return { cols: 3, rows: 2 };
  return { cols: 4, rows: 2 };
}

// ── Types ────────────────────────────────────────────────────
export type ViewportTier = 'mobile' | 'tablet' | 'desktop';
export type SidebarMode = 'overlay' | 'inline';

export interface MeetingLayoutPolicy {
  /** Current viewport tier */
  tier: ViewportTier;

  /** Max tiles visible above-the-fold (local + remote) */
  tileCap: number;

  /** Max remote tiles above-the-fold (tileCap - 1 for local) */
  remoteCap: number;

  /** Number of columns used in the visible page of the grid */
  gridColCount: number;

  /** Number of rows used in the visible page of the grid */
  visibleRows: number;

  /** Number of tiles visible in the screen-share strip */
  stripTileCap: number;

  /** Whether sidebar shrinks the stage (inline) or floats over it (overlay).
   *  CSS breakpoint in SidebarShell handles visual positioning;
   *  this flag is for JS logic that needs to know. */
  sidebarMode: SidebarMode;

  /** Whether to show the participant strip below screen share.
   *  Hidden when screen sharing + sidebar open on narrow screens. */
  showParticipantStrip: boolean;
}

// ── Hook ─────────────────────────────────────────────────────
export function useMeetingLayoutPolicy(
  participantCount: number,
  isScreenSharing: boolean,
  isSidebarOpen: boolean,
): MeetingLayoutPolicy {
  const isTabletUp = useMediaQuery(BP_TABLET);
  const isDesktopUp = useMediaQuery(BP_DESKTOP);
  const isWideUp = useMediaQuery(BP_WIDE);

  // Tier
  const tier: ViewportTier = isDesktopUp ? 'desktop' : isTabletUp ? 'tablet' : 'mobile';

  // Tile cap
  const tileCap = isWideUp ? TILE_CAP.desktop : isTabletUp ? TILE_CAP.tablet : TILE_CAP.mobile;
  const remoteCap = Math.max(0, tileCap - 1);

  // Grid shape — square-tile cols × rows for the current visible count
  const visibleCount = Math.min(participantCount, tileCap);
  const { cols: gridColCount, rows: visibleRows } = getGridShape(visibleCount, tier);

  // Sidebar mode — overlay below md, inline at md+
  const sidebarMode: SidebarMode = isDesktopUp ? 'inline' : 'overlay';

  // Screen-share strip — hide when space is constrained
  const showParticipantStrip = !isScreenSharing || !isSidebarOpen || isWideUp;

  return {
    tier,
    tileCap,
    remoteCap,
    gridColCount,
    visibleRows,
    stripTileCap: STRIP_TILE_CAP,
    sidebarMode,
    showParticipantStrip,
  };
}
