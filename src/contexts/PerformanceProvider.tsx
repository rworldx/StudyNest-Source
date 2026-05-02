import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SimpleIndexedDbStore } from '../perf/indexedDb';
import { AnyRecord, InstantQueueItem, PerformanceContext, PerformanceContextValue } from './PerformanceContext.context';

export const PerformanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const memoryCache = useRef<Map<string, unknown>>(new Map());
  const dbStoreRef = useRef(new SimpleIndexedDbStore<unknown>({ dbName: 'studynest-cache', storeName: 'v1', version: 1 }));

  const cacheGet = useCallback(async (key: string) => {
    if (memoryCache.current.has(key)) return memoryCache.current.get(key);
    try {
      const v = await dbStoreRef.current.get(key);
      if (typeof v !== 'undefined') memoryCache.current.set(key, v);
      return v;
    } catch {
      return undefined;
    }
  }, []);

  const cacheSet = useCallback(async (key: string, value: unknown) => {
    memoryCache.current.set(key, value);
    try { await dbStoreRef.current.set(key, value); } catch (e) { console.warn('Cache set failed:', e); }
  }, []);

  const clearCache = useCallback(async () => {
    memoryCache.current.clear();
    try {
      await dbStoreRef.current.clear();
    } catch (e) {
      console.warn('Cache clear failed:', e);
    }
  }, []);

  const [optimisticState, setOptimisticState] = useState<AnyRecord>({});
  const syncQueue = useRef<InstantQueueItem[]>([]);

  const processQueue = useCallback(async () => {
    const batch = syncQueue.current.splice(0, 10);
    await Promise.allSettled(batch.map(async (item) => {
      try {
        await item.syncFn(item.value);
      } catch {
        setOptimisticState((prev) => {
          const next = { ...prev } as AnyRecord;
          delete next[item.key];
          return next;
        });
      }
    }));
  }, []);

  const instantUpdate = useCallback((key: string, value: unknown, syncFn: InstantQueueItem['syncFn']) => {
    setOptimisticState((prev) => ({ ...prev, [key]: value }));
    syncQueue.current.push({ key, value, syncFn, timestamp: Date.now() });
    
    // Safety check for requestIdleCallback
    const requestIdle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const idle = requestIdle ? requestIdle.bind(window) : ((cb: () => void) => setTimeout(cb, 0));
    idle(() => { processQueue(); });
  }, [processQueue]);

  const behaviorRef = useRef<Record<string, number>>({});
  const trackAction = useCallback((action: string) => {
    try {
      const current = window.location.pathname;
      const pattern = `${current}->${action}`;
      behaviorRef.current[pattern] = (behaviorRef.current[pattern] || 0) + 1;
    } catch (e) { console.warn('trackAction failed:', e); }
  }, []);

  useEffect(() => {
    const requestIdle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const idle = requestIdle ? requestIdle.bind(window) : ((cb: () => void) => setTimeout(cb, 150));
    
    const preloadForAction = (action: string) => {
      try {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = `/${action}`;
        document.head.appendChild(link);
        setTimeout(() => { try { document.head.removeChild(link); } catch { /* ignore */ } }, 10_000);
      } catch { /* ignore */ }
    };

    const predict = () => {
      const current = window.location.pathname;
      const entries = Object.entries(behaviorRef.current).filter(([k]) => k.startsWith(current + '->'));
      entries.sort((a, b) => (b[1] as number) - (a[1] as number));
      const top = entries[0];
      if (top) {
        const action = top[0].split('->')[1];
        if (action) idle(() => preloadForAction(action));
      }
    };

    const interval = setInterval(predict, 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClear = () => {
      console.log('[PerformanceProvider] Clearing cache via event...');
      clearCache();
    };
    window.addEventListener('performance:clear-cache', handleClear);
    return () => window.removeEventListener('performance:clear-cache', handleClear);
  }, [clearCache]);

  const value = useMemo<PerformanceContextValue>(() => ({
    cacheGet,
    cacheSet,
    clearCache,
    instantUpdate,
    optimisticState,
    trackAction,
  }), [cacheGet, cacheSet, clearCache, instantUpdate, optimisticState, trackAction]);

  return (
    <PerformanceContext.Provider value={value}>
      {children}
    </PerformanceContext.Provider>
  );
};
