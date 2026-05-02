import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { apiService } from '../services/api';

export type PageState = Record<string, unknown>;

export type NavigationContextType = {
  saveScrollPosition: (key: string, position: number) => void;
  getScrollPosition: (key: string) => number;
  saveElementScroll: (key: string, position: number) => void;
  getElementScroll: (key: string) => number;
  savePageState: (key: string, state: PageState) => void;
  getPageState: (key: string) => PageState | undefined;
  clearForKey: (key: string) => void;
  pushHistory: (path: string) => void;
};

export const NavigationContext = createContext<NavigationContextType | null>(null);

export const useNavigationState = () => {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigationState must be used within NavigationProvider');
  return ctx;
};

// Smart scroll restoration helper for dynamic lists
export function smartScrollRestore(targetY: number, maxRetries = 6) {
  if (targetY <= 0) return;
  let tries = 0;
  const tick = () => {
    if (Math.abs(window.scrollY - targetY) <= 2) return;
    setTimeout(() => {
      window.scrollTo(0, targetY);
      tries += 1;
      if (tries < maxRetries) tick();
    }, 120);
  };
  tick();
}

// Hook: window scroll persistence
export function useScrollPersistence(key?: string) {
  const { pathname, search } = useLocation();
  const nav = useNavigationState();
  const computedKey = key || `${pathname}${search}`;

  useEffect(() => {
    const y = nav.getScrollPosition(computedKey);
    if (y > 0) {
      const id = setTimeout(() => smartScrollRestore(y), 80);
      return () => clearTimeout(id);
    }
  }, [computedKey, nav]);

  useEffect(() => {
    const save = () => nav.saveScrollPosition(computedKey, window.scrollY);
    window.addEventListener('beforeunload', save);
    return () => {
      save();
      window.removeEventListener('beforeunload', save);
    };
  }, [computedKey, nav]);
}

// Hook: element scroll persistence
export function useElementScrollPersistence(ref: React.RefObject<HTMLElement>, key: string) {
  const nav = useNavigationState();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const y = nav.getElementScroll(key);
    if (y > 0) {
      const id = setTimeout(() => {
        node.scrollTop = y;
      }, 60);
      return () => clearTimeout(id);
    }
  }, [ref, key, nav]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const save = () => nav.saveElementScroll(key, node.scrollTop);
    const onScroll = () => {
      save();
    };
    node.addEventListener('scroll', onScroll);
    window.addEventListener('beforeunload', save);
    return () => {
      save();
      node.removeEventListener('scroll', onScroll);
      window.removeEventListener('beforeunload', save);
    };
  }, [ref, key, nav]);
}

// Hook: page state persistence helper
export function usePageStatePersistence<T extends PageState>(pageKey: string, initial: T) {
  const nav = useNavigationState();
  const stateRef = useRef<T>((() => {
    const saved = nav.getPageState(pageKey) as T | undefined;
    return (saved ? { ...initial, ...saved } : initial);
  })());

  const get = useCallback(() => stateRef.current, []);
  const set = useCallback((next: Partial<T>) => {
    stateRef.current = { ...stateRef.current, ...next } as T;
    nav.savePageState(pageKey, stateRef.current);
  }, [nav, pageKey]);

  useEffect(() => {
    const persist = () => nav.savePageState(pageKey, stateRef.current);
    window.addEventListener('beforeunload', persist);
    return () => {
      persist();
      window.removeEventListener('beforeunload', persist);
    };
  }, [nav, pageKey]);

  return [get, set] as const;
}

// Optional cross-device sync
export async function syncNavigationStateToServer(snapshot: {
  path: string;
  scrollPosition: number;
  pageState?: PageState;
}) {
  try {
    await (apiService as { saveNavigationState?: (s: unknown) => Promise<void> }).saveNavigationState?.(snapshot);
  } catch {
    // ignore
  }
}
