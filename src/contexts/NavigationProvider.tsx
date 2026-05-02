import React, { useEffect, useMemo, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { NavigationContext, NavigationContextType, PageState } from './NavigationContext.context';

function useStableMap<T extends string | number, V>() {
  const ref = useRef<Map<T, V>>(new Map());
  return ref.current;
}

const STORAGE_SCROLL_KEY = 'nav.scrollPositions';
const STORAGE_ELEMENT_SCROLL_KEY = 'nav.elementScroll';
const STORAGE_PAGE_STATE_KEY = 'nav.pageStates';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, value: T) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}

export const NavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const scrollPositions = useStableMap<string, number>();
  const elementScrollPositions = useStableMap<string, number>();
  const pageStates = useStableMap<string, PageState>();

  const initializedRef = useRef(false);
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const scroll = loadFromStorage<Record<string, number>>(STORAGE_SCROLL_KEY, {});
    const element = loadFromStorage<Record<string, number>>(STORAGE_ELEMENT_SCROLL_KEY, {});
    const pages = loadFromStorage<Record<string, PageState>>(STORAGE_PAGE_STATE_KEY, {});
    Object.entries(scroll).forEach(([k, v]) => scrollPositions.set(k, v));
    Object.entries(element).forEach(([k, v]) => elementScrollPositions.set(k, v));
    Object.entries(pages).forEach(([k, v]) => pageStates.set(k, v));
  }, [scrollPositions, elementScrollPositions, pageStates]);

  useEffect(() => {
    const persistAll = () => {
      saveToStorage(STORAGE_SCROLL_KEY, Object.fromEntries(scrollPositions));
      saveToStorage(STORAGE_ELEMENT_SCROLL_KEY, Object.fromEntries(elementScrollPositions));
      saveToStorage(STORAGE_PAGE_STATE_KEY, Object.fromEntries(pageStates));
    };
    window.addEventListener('beforeunload', persistAll);
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') persistAll();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', persistAll);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [scrollPositions, elementScrollPositions, pageStates]);

  useEffect(() => {
    const handler = (event: PopStateEvent) => {
      const y = (event.state && (event.state as { scrollY?: number }).scrollY) || 0;
      if (typeof y === 'number' && y >= 0) {
        setTimeout(() => window.scrollTo(0, y), 80);
      }
    };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);

  useEffect(() => {
    try {
      const current = history.state || {};
      const withY = { ...current, scrollY: window.scrollY };
      history.replaceState(withY, '');
    } catch { /* ignore */ }
  }, [location]);

  useEffect(() => {
    try {
      const prev = sessionStorage.getItem('nav.currPath') || '';
      sessionStorage.setItem('nav.prevPath', prev);
      sessionStorage.setItem('nav.currPath', `${location.pathname}${location.search}`);
    } catch { /* ignore */ }
  }, [location]);

  const pushHistory = useCallback((path: string) => {
    try {
      const curr = sessionStorage.getItem('nav.currPath') || '';
      if (curr) sessionStorage.setItem('nav.prevPath', curr);
      sessionStorage.setItem('nav.currPath', path);
    } catch { /* ignore */ }
  }, []);

  const saveScrollPosition = useCallback((key: string, position: number) => {
    scrollPositions.set(key, position);
  }, [scrollPositions]);

  const getScrollPosition = useCallback((key: string) => {
    return scrollPositions.get(key) ?? 0;
  }, [scrollPositions]);

  const saveElementScroll = useCallback((key: string, position: number) => {
    elementScrollPositions.set(key, position);
  }, [elementScrollPositions]);

  const getElementScroll = useCallback((key: string) => {
    return elementScrollPositions.get(key) ?? 0;
  }, [elementScrollPositions]);

  const savePageState = useCallback((key: string, state: PageState) => {
    pageStates.set(key, state);
  }, [pageStates]);

  const getPageState = useCallback((key: string) => {
    return pageStates.get(key);
  }, [pageStates]);

  const clearForKey = useCallback((key: string) => {
    scrollPositions.delete(key);
    elementScrollPositions.delete(key);
    pageStates.delete(key);
  }, [scrollPositions, elementScrollPositions, pageStates]);

  const value = useMemo<NavigationContextType>(() => ({
    saveScrollPosition,
    getScrollPosition,
    saveElementScroll,
    getElementScroll,
    savePageState,
    getPageState,
    clearForKey,
    pushHistory,
  }), [
    saveScrollPosition,
    getScrollPosition,
    saveElementScroll,
    getElementScroll,
    savePageState,
    getPageState,
    clearForKey,
    pushHistory,
  ]);

  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
};
