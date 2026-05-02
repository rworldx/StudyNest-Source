// Bookmarks utility for client-side persistence
const BOOKMARKS_KEY = 'studynest_bookmarked_notes';
const BOOKMARKS_CACHE_KEY = 'studynest_bookmarks_cache';

export interface BookmarkedNote {
  id: string;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: string;
  timestamp?: string | Date;
  visibility?: string;
  likes?: number;
  comments?: import('../types').NoteComment[]; 
  commentCount?: number;
  shares?: number;
}

function readIds(): string[] {
  try {
    const stored = localStorage.getItem(BOOKMARKS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.error('Failed to read bookmarks:', err);
  }
  return [];
}

function writeIds(ids: string[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(ids));
  } catch (err) {
    console.error('Failed to write bookmarks:', err);
  }
}

function readCache(): Record<string, BookmarkedNote> {
  try {
    const stored = localStorage.getItem(BOOKMARKS_CACHE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore cache read errors
  }
  return {};
}

function writeCache(cache: Record<string, BookmarkedNote>) {
  try {
    localStorage.setItem(BOOKMARKS_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore cache write errors
  }
}

export function getBookmarkedIds(): string[] {
  return readIds();
}

export function isBookmarked(id: string): boolean {
  return readIds().includes(id);
}

export function getBookmarkedNotes(): BookmarkedNote[] {
  const ids = readIds();
  const cache = readCache();
  return ids.map((id) => cache[id]).filter(Boolean);
}

export function setBookmark(note: BookmarkedNote, bookmarked: boolean): void {
  const ids = readIds();
  const cache = readCache();
  const exists = ids.includes(note.id);
  if (bookmarked && !exists) {
    ids.unshift(note.id);
    cache[note.id] = { ...note, timestamp: note.timestamp ? String(note.timestamp) : new Date().toISOString() };
  } else if (!bookmarked && exists) {
    const idx = ids.indexOf(note.id);
    if (idx >= 0) ids.splice(idx, 1);
    delete cache[note.id];
  } else if (bookmarked && exists) {
    // update cache with latest content
    cache[note.id] = { ...cache[note.id], ...note };
  }
  writeIds(ids);
  writeCache(cache);
  try {
    // Broadcast update event so Bookmarks page refreshes immediately
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('studynest:bookmarks-updated'));
      try {
        localStorage.setItem('studynest:bookmarks-ping', String(Date.now()));
      } catch {
        // Ignore ping failure
      }
    }
  } catch {
    // Ignore broadcast failure
  }
}

export function toggleBookmark(note: BookmarkedNote): boolean {
  const current = isBookmarked(note.id);
  setBookmark(note, !current);
  return !current;
}
