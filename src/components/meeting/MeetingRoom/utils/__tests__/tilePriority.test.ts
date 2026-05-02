/**
 * Unit tests for the tile priority + sort system.
 *
 * Run with: npm run test:unit
 * (requires vitest — install once with: npm install -D vitest)
 */

import { describe, it, expect } from 'vitest';
import {
  getTilePriority,
  sortTileInputs,
  buildSortSignature,
  resolveHeroId,
  TileSortInput,
  HeroCandidate,
} from '../tilePriority';

// ── Helpers ──────────────────────────────────────────────────

function tile(
  id: string,
  role: TileSortInput['role'] = 'participant',
  opts: Partial<TileSortInput> = {},
): TileSortInput {
  return { id, isLocal: false, role, isScreenSharing: false, ...opts };
}

const LOCAL = 'user-local';

// ── getTilePriority ───────────────────────────────────────────

describe('getTilePriority', () => {
  it('pinned user has priority 0', () => {
    const t = tile('A');
    expect(getTilePriority(t, 'A', null, LOCAL)).toBe(0);
  });

  it('pinned takes precedence over screen share', () => {
    const t = tile('A', 'participant', { isScreenSharing: true });
    expect(getTilePriority(t, 'A', null, LOCAL)).toBe(0); // pinned wins, not 1
  });

  it('pinned takes precedence over speaker', () => {
    const t = tile('A');
    expect(getTilePriority(t, 'A', 'A', LOCAL)).toBe(0);
  });

  it('screen sharer has priority 1', () => {
    const t = tile('A', 'participant', { isScreenSharing: true });
    expect(getTilePriority(t, null, null, LOCAL)).toBe(1);
  });

  it('screen sharer wins over speaker', () => {
    const t = tile('A', 'participant', { isScreenSharing: true });
    expect(getTilePriority(t, null, 'A', LOCAL)).toBe(1); // share (1) wins over speaker (2)
  });

  it('active speaker has priority 2', () => {
    const t = tile('A');
    expect(getTilePriority(t, null, 'A', LOCAL)).toBe(2);
  });

  it('speaker wins over local user', () => {
    const local = tile(LOCAL, 'participant', { isLocal: true });
    expect(getTilePriority(local, null, 'A', LOCAL)).toBe(3); // local is 3
    const speaker = tile('A');
    expect(getTilePriority(speaker, null, 'A', LOCAL)).toBe(2); // speaker beats local
  });

  it('local user (Me) has priority 3 when not pinned/sharing/speaking', () => {
    const t = tile(LOCAL, 'participant', { isLocal: true });
    expect(getTilePriority(t, null, null, LOCAL)).toBe(3);
  });

  it('local user identified by isLocal flag', () => {
    const t = tile('other-id', 'participant', { isLocal: true });
    expect(getTilePriority(t, null, null, LOCAL)).toBe(3);
  });

  it('local user identified by id matching localUserId', () => {
    const t = tile(LOCAL, 'viewer');
    expect(getTilePriority(t, null, null, LOCAL)).toBe(3); // local-id match beats viewer(7)
  });

  it('host has priority 4', () => {
    const t = tile('A', 'host');
    expect(getTilePriority(t, null, null, LOCAL)).toBe(4);
  });

  it('co-host has priority 5', () => {
    const t = tile('A', 'co-host');
    expect(getTilePriority(t, null, null, LOCAL)).toBe(5);
  });

  it('participant has priority 6', () => {
    const t = tile('A', 'participant');
    expect(getTilePriority(t, null, null, LOCAL)).toBe(6);
  });

  it('viewer has priority 7', () => {
    const t = tile('A', 'viewer');
    expect(getTilePriority(t, null, null, LOCAL)).toBe(7);
  });

  it('unknown role falls back to 8', () => {
    const t = tile('A', 'unknown-role' as never);
    expect(getTilePriority(t, null, null, LOCAL)).toBe(8);
  });
});

// ── sortTileInputs ────────────────────────────────────────────

describe('sortTileInputs', () => {
  it('sorts by priority: pinned first', () => {
    const tiles = [tile('viewer', 'viewer'), tile('host', 'host'), tile('pinned', 'participant')];
    const sorted = sortTileInputs(tiles, 'pinned', null, LOCAL);
    expect(sorted[0].id).toBe('pinned');
  });

  it('pinned beats screen sharer', () => {
    const tiles = [
      tile('sharer', 'participant', { isScreenSharing: true }),
      tile('pinned', 'viewer'),
    ];
    const sorted = sortTileInputs(tiles, 'pinned', null, LOCAL);
    expect(sorted[0].id).toBe('pinned');
    expect(sorted[1].id).toBe('sharer');
  });

  it('screen sharer beats speaker', () => {
    const tiles = [
      tile('speaker', 'participant'),
      tile('sharer', 'participant', { isScreenSharing: true }),
    ];
    const sorted = sortTileInputs(tiles, null, 'speaker', LOCAL);
    expect(sorted[0].id).toBe('sharer'); // priority 1
    expect(sorted[1].id).toBe('speaker'); // priority 2
  });

  it('speaker beats local user', () => {
    const tiles = [
      tile(LOCAL, 'participant', { isLocal: true }),
      tile('speaker', 'participant'),
    ];
    const sorted = sortTileInputs(tiles, null, 'speaker', LOCAL);
    expect(sorted[0].id).toBe('speaker'); // priority 2
    expect(sorted[1].id).toBe(LOCAL);     // priority 3
  });

  it('local user beats host', () => {
    const tiles = [
      tile('host-user', 'host'),
      tile(LOCAL, 'participant', { isLocal: true }),
    ];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    expect(sorted[0].id).toBe(LOCAL);      // priority 3
    expect(sorted[1].id).toBe('host-user'); // priority 4
  });

  it('host beats co-host', () => {
    const tiles = [tile('cohost', 'co-host'), tile('host', 'host')];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    expect(sorted[0].id).toBe('host');
    expect(sorted[1].id).toBe('cohost');
  });

  it('co-host beats participant', () => {
    const tiles = [tile('member', 'participant'), tile('cohost', 'co-host')];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    expect(sorted[0].id).toBe('cohost');
    expect(sorted[1].id).toBe('member');
  });

  it('participant beats viewer', () => {
    const tiles = [tile('viewer', 'viewer'), tile('member', 'participant')];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    expect(sorted[0].id).toBe('member');
    expect(sorted[1].id).toBe('viewer');
  });

  it('full priority chain: pinned > sharer > speaker > me > host > cohost > participant > viewer', () => {
    const tiles = [
      tile('viewer', 'viewer'),
      tile('member', 'participant'),
      tile('cohost', 'co-host'),
      tile('host', 'host'),
      tile(LOCAL, 'participant', { isLocal: true }),
      tile('speaker', 'participant'),
      tile('sharer', 'host', { isScreenSharing: true }),
      tile('pinned', 'viewer'),
    ];
    const sorted = sortTileInputs(tiles, 'pinned', 'speaker', LOCAL);
    expect(sorted.map(t => t.id)).toEqual([
      'pinned',   // 0
      'sharer',   // 1 (host but sharing)
      'speaker',  // 2
      LOCAL,      // 3
      'host',     // 4
      'cohost',   // 5
      'member',   // 6
      'viewer',   // 7
    ]);
  });

  // ── Stable tie-break ──────────────────────────────────────
  it('same priority → stable alphabetic tie-break by userId', () => {
    const tiles = [tile('zzz', 'participant'), tile('aaa', 'participant'), tile('mmm', 'participant')];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    expect(sorted.map(t => t.id)).toEqual(['aaa', 'mmm', 'zzz']);
  });

  it('tie-break is idempotent — same input always produces same output', () => {
    const tiles = [tile('B', 'participant'), tile('A', 'participant'), tile('C', 'participant')];
    const run1 = sortTileInputs(tiles, null, null, LOCAL).map(t => t.id);
    const run2 = sortTileInputs([...tiles].reverse(), null, null, LOCAL).map(t => t.id);
    expect(run1).toEqual(run2);
  });

  it('does not mutate the input array', () => {
    const tiles = [tile('B', 'participant'), tile('A', 'host')];
    const original = [...tiles];
    sortTileInputs(tiles, null, null, LOCAL);
    expect(tiles).toEqual(original);
  });

  // ── Join/leave ────────────────────────────────────────────
  it('new participant is inserted at correct priority position', () => {
    const before = [
      tile(LOCAL, 'participant', { isLocal: true }),
      tile('host', 'host'),
    ];
    const after = [
      tile(LOCAL, 'participant', { isLocal: true }),
      tile('host', 'host'),
      tile('new-viewer', 'viewer'),
    ];
    const sortedBefore = sortTileInputs(before, null, null, LOCAL).map(t => t.id);
    const sortedAfter = sortTileInputs(after, null, null, LOCAL).map(t => t.id);
    expect(sortedBefore).toEqual([LOCAL, 'host']);
    expect(sortedAfter).toEqual([LOCAL, 'host', 'new-viewer']);
  });

  it('removes departing participant without affecting remaining order', () => {
    const after = [tile(LOCAL, 'participant', { isLocal: true }), tile('host', 'host')];
    const sortedAfter = sortTileInputs(after, null, null, LOCAL).map(t => t.id);
    expect(sortedAfter).toEqual([LOCAL, 'host']);
  });
});

// ── buildSortSignature ────────────────────────────────────────

describe('buildSortSignature', () => {
  it('produces same string when only mic changes (mic not included)', () => {
    // Simulate two renders: only mic changed between them (not in TileSortInput)
    const tiles1: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: false }];
    const tiles2: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: false }]; // mic toggle wouldn't appear here
    expect(buildSortSignature(tiles1, null, null)).toBe(buildSortSignature(tiles2, null, null));
  });

  it('produces different string when screen sharing starts', () => {
    const tiles1: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: false }];
    const tiles2: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: true }];
    expect(buildSortSignature(tiles1, null, null)).not.toBe(buildSortSignature(tiles2, null, null));
  });

  it('produces different string when role changes', () => {
    const tiles1: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: false }];
    const tiles2: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'co-host', isScreenSharing: false }];
    expect(buildSortSignature(tiles1, null, null)).not.toBe(buildSortSignature(tiles2, null, null));
  });

  it('produces different string when pinnedUserId changes', () => {
    const tiles: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: false }];
    expect(buildSortSignature(tiles, null, null)).not.toBe(buildSortSignature(tiles, 'A', null));
  });

  it('produces different string when stableSpeakerId changes', () => {
    const tiles: TileSortInput[] = [{ id: 'A', isLocal: false, role: 'participant', isScreenSharing: false }];
    expect(buildSortSignature(tiles, null, null)).not.toBe(buildSortSignature(tiles, null, 'A'));
  });

  it('is order-independent — same tiles in different order produce same string', () => {
    const t1: TileSortInput = { id: 'A', isLocal: false, role: 'participant', isScreenSharing: false };
    const t2: TileSortInput = { id: 'B', isLocal: false, role: 'host', isScreenSharing: false };
    expect(buildSortSignature([t1, t2], null, null)).toBe(buildSortSignature([t2, t1], null, null));
  });
});

// ── resolveHeroId ─────────────────────────────────────────────

function hero(
  id: string,
  opts: Partial<HeroCandidate> = {},
): HeroCandidate {
  return { id, isLocal: false, isScreenSharing: false, ...opts };
}

describe('resolveHeroId', () => {
  it('returns null when nobody is sharing', () => {
    const candidates = [hero('A'), hero('B'), hero(LOCAL, { isLocal: true })];
    expect(resolveHeroId(candidates, false, null)).toBeNull();
  });

  it('local sharer → hero', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true, isScreenSharing: true }),
      hero('A'),
    ];
    expect(resolveHeroId(candidates, true, null)).toBe(LOCAL);
  });

  it('remote sharer → hero when local is not sharing', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true }),
      hero('A', { isScreenSharing: true }),
      hero('B'),
    ];
    expect(resolveHeroId(candidates, false, null)).toBe('A');
  });

  it('pinned user who IS sharing → always hero (beats local sharer)', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true, isScreenSharing: true }),
      hero('pinned-remote', { isScreenSharing: true }),
    ];
    // Both are sharing, but pinned remote should win
    expect(resolveHeroId(candidates, true, 'pinned-remote')).toBe('pinned-remote');
  });

  it('pinned user who is NOT sharing → does NOT become hero', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true }),
      hero('pinned-viewer'),
      hero('actual-sharer', { isScreenSharing: true }),
    ];
    // Pinned non-sharer must NOT override the actual sharer
    expect(resolveHeroId(candidates, false, 'pinned-viewer')).toBe('actual-sharer');
  });

  it('pinned non-sharer + local sharing → local is hero', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true, isScreenSharing: true }),
      hero('pinned-viewer'),
    ];
    expect(resolveHeroId(candidates, true, 'pinned-viewer')).toBe(LOCAL);
  });

  it('multiple remote sharers → first in sorted order wins', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true }),
      hero('sharer-B', { isScreenSharing: true }),
      hero('sharer-A', { isScreenSharing: true }),
    ];
    // Candidates are already in sort order, so first one wins
    expect(resolveHeroId(candidates, false, null)).toBe('sharer-B');
  });

  it('pinned sharer beats other remote sharers', () => {
    const candidates = [
      hero(LOCAL, { isLocal: true }),
      hero('first-sharer', { isScreenSharing: true }),
      hero('pinned-sharer', { isScreenSharing: true }),
    ];
    expect(resolveHeroId(candidates, false, 'pinned-sharer')).toBe('pinned-sharer');
  });

  it('returns null when pinnedUserId is set but nobody shares', () => {
    const candidates = [hero(LOCAL, { isLocal: true }), hero('A')];
    expect(resolveHeroId(candidates, false, 'A')).toBeNull();
  });
});

// ── Panel ordering consistency ────────────────────────────────
// allParticipants is derived from sortedTiles, so within each role group
// participants should maintain their sorted order.

describe('panel ordering via sortTileInputs', () => {
  it('within same role group, maintains stable priority order', () => {
    const tiles = [
      tile('viewer-Z', 'viewer'),
      tile('viewer-A', 'viewer'),
      tile('viewer-M', 'viewer'),
    ];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    const viewerIds = sorted.filter(t => t.role === 'viewer').map(t => t.id);
    // All viewers, same priority → tie-break by id (alphabetic)
    expect(viewerIds).toEqual(['viewer-A', 'viewer-M', 'viewer-Z']);
  });

  it('speaker within a role group floats to top of overall order', () => {
    const tiles = [
      tile('host-user', 'host'),
      tile('speaker-participant', 'participant'),
      tile('silent-participant', 'participant'),
      tile(LOCAL, 'participant', { isLocal: true }),
    ];
    const sorted = sortTileInputs(tiles, null, 'speaker-participant', LOCAL);
    // speaker (priority 2) → local (3) → host (4) → silent participant (6)
    expect(sorted.map(t => t.id)).toEqual([
      'speaker-participant',
      LOCAL,
      'host-user',
      'silent-participant',
    ]);
  });

  it('groups are implicitly correct when derived from sorted order', () => {
    const tiles = [
      tile('v1', 'viewer'),
      tile('p1', 'participant'),
      tile('h1', 'host'),
      tile('c1', 'co-host'),
      tile(LOCAL, 'participant', { isLocal: true }),
    ];
    const sorted = sortTileInputs(tiles, null, null, LOCAL);
    // local (3) → host (4) → co-host (5) → participants (6) → viewer (7)
    // Within participant group: LOCAL already extracted, so only p1 remains
    const roles = sorted.map(t => `${t.id}:${t.role}`);
    expect(roles).toEqual([
      `${LOCAL}:participant`, // priority 3 (me)
      'h1:host',             // priority 4
      'c1:co-host',          // priority 5
      'p1:participant',      // priority 6
      'v1:viewer',           // priority 7
    ]);
  });
});
