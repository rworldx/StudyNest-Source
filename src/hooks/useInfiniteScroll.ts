import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';

type FetchParams = { cursor?: string | null; limit?: number } & Record<string, unknown>;
type Fetcher<T> = (params: FetchParams) => Promise<
  | { data: T[]; pagination?: { hasMore?: boolean; nextCursor?: string | null } }
  | { items?: T[]; hasMore?: boolean; nextCursor?: string | null }
>;

interface TabCache<T> {
  data: T[];
  cursor: string | null;
  hasMore: boolean;
}

export function useInfiniteScroll<T>(fetchFunction: Fetcher<T>, limit: number = 20, cacheKey?: string) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const cursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const mountedRef = useRef(true);
  const fetchRef = useRef(fetchFunction);
  // Synchronously update fetchRef so reset() never uses a stale fetcher
  fetchRef.current = fetchFunction;

  // Per-key cache so tab switches are instant on revisit
  const tabCacheRef = useRef<Map<string, TabCache<T>>>(new Map());
  const activeKeyRef = useRef(cacheKey || '');

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const { ref, inView } = useInView({ threshold: 0.1, triggerOnce: false, rootMargin: '200px' });

  const silentRefreshingRef = useRef(false);

  const doFetch = useCallback(async () => {
    if (loadingRef.current || !hasMoreRef.current) return;

    loadingRef.current = true;
    setLoading(true);

    try {
      const cursor = cursorRef.current;
      const resp = await fetchRef.current({ cursor, limit }) as { 
        data?: T[]; 
        items?: T[]; 
        pagination?: { hasMore?: boolean; nextCursor?: string | null }; 
        hasMore?: boolean; 
        nextCursor?: string | null 
      };
      if (!mountedRef.current) return;

      const newData: T[] = resp?.data || resp?.items || [];
      const nextCursor: string | null = resp?.pagination?.nextCursor ?? resp?.nextCursor ?? null;
      const more: boolean = resp?.pagination?.hasMore ?? resp?.hasMore ?? (newData.length >= limit);

      cursorRef.current = nextCursor;
      hasMoreRef.current = Boolean(more);

      setData(prev => {
        const merged = [...prev, ...newData];
        // Deduplicate by ID
        const unique = Array.from(new Map(merged.map((item) => [((item as unknown) as { id?: string; _id?: string }).id || ((item as unknown) as { id?: string; _id?: string })._id, item])).values());
        const key = activeKeyRef.current;
        if (key) {
          tabCacheRef.current.set(key, { data: unique, cursor: nextCursor, hasMore: Boolean(more) });
        }
        return unique;
      });
      setHasMore(Boolean(more));
    } catch (e) {
      console.error('Infinite load failed:', e);
      if (mountedRef.current) {
        hasMoreRef.current = false;
        setHasMore(false);
      }
    } finally {
      if (mountedRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [limit]);

  // Silently re-fetch page 1 and replace list without loading state.
  // Captures the cacheKey at call time and only applies if it still matches.
  const silentRefresh = useCallback(async () => {
    if (silentRefreshingRef.current || loadingRef.current) return;
    const keyAtStart = activeKeyRef.current;
    silentRefreshingRef.current = true;
    const prevCursor = cursorRef.current;

    try {
      const resp = await fetchRef.current({ cursor: null, limit }) as {
        data?: T[];
        items?: T[];
        pagination?: { hasMore?: boolean; nextCursor?: string | null };
        hasMore?: boolean;
        nextCursor?: string | null
      };
      if (!mountedRef.current) return;
      // Tab changed while we were fetching — discard stale result
      if (activeKeyRef.current !== keyAtStart) return;

      const newData: T[] = resp?.data || resp?.items || [];
      const nextCursor: string | null = resp?.pagination?.nextCursor ?? resp?.nextCursor ?? null;
      const more: boolean = resp?.pagination?.hasMore ?? resp?.hasMore ?? (newData.length >= limit);

      cursorRef.current = nextCursor;
      hasMoreRef.current = Boolean(more);

      const unique = Array.from(new Map(newData.map((item) => [((item as unknown) as { id?: string; _id?: string }).id || ((item as unknown) as { id?: string; _id?: string })._id, item])).values());
      setData(unique);
      setHasMore(Boolean(more));

      const key = activeKeyRef.current;
      if (key) {
        tabCacheRef.current.set(key, { data: unique, cursor: nextCursor, hasMore: Boolean(more) });
      }
    } catch {
      cursorRef.current = prevCursor;
    } finally {
      silentRefreshingRef.current = false;
    }
  }, [limit]);

  // When cacheKey changes: restore from cache or fetch fresh
  useEffect(() => {
    const key = cacheKey || '';
    activeKeyRef.current = key;
    loadingRef.current = false;

    const cached = key ? tabCacheRef.current.get(key) : undefined;
    if (cached && cached.data.length > 0) {
      setData(cached.data);
      cursorRef.current = cached.cursor;
      hasMoreRef.current = cached.hasMore;
      setHasMore(cached.hasMore);
      setLoading(false);
      // Silent background refresh so cached data stays fresh
      setTimeout(() => silentRefresh(), 0);
    } else {
      cursorRef.current = null;
      hasMoreRef.current = true;
      setData([]);
      setHasMore(true);
      setLoading(false);
      setTimeout(() => doFetch(), 0);
    }
  }, [cacheKey, silentRefresh, doFetch]);

  // Initial fetch on mount (only if no cacheKey mechanism triggered it)
  const didInitRef = useRef(false);
  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      if (!cacheKey || !tabCacheRef.current.has(cacheKey)) {
        doFetch();
      }
    }
  }, [cacheKey, doFetch]);

  useEffect(() => {
    if (inView && !loadingRef.current && hasMoreRef.current) {
      doFetch();
    }
  }, [inView, doFetch]);

  const reset = useCallback(() => {
    const key = activeKeyRef.current;
    if (key) tabCacheRef.current.delete(key);
    cursorRef.current = null;
    hasMoreRef.current = true;
    loadingRef.current = false;
    setData([]);
    setHasMore(true);
    setLoading(false);
    setTimeout(() => doFetch(), 0);
  }, [doFetch]);

  const prepend = useCallback((item: T) => {
    setData(prev => {
      const merged = [item, ...prev];
      const next = Array.from(new Map(merged.map((i) => [((i as unknown) as { id?: string; _id?: string }).id || ((i as unknown) as { id?: string; _id?: string })._id, i])).values());
      const key = activeKeyRef.current;
      if (key) {
        const c = tabCacheRef.current.get(key);
        if (c) tabCacheRef.current.set(key, { ...c, data: next });
      }
      return next;
    });
  }, []);

  const updateItem = useCallback((predicate: (item: T) => boolean, updater: (item: T) => T) => {
    setData(prev => prev.map(item => predicate(item) ? updater(item) : item));
  }, []);

  const removeItem = useCallback((predicate: (item: T) => boolean) => {
    setData(prev => prev.filter(item => !predicate(item)));
  }, []);

  return {
    data,
    loading,
    hasMore,
    loadMoreRef: ref,
    loadMore: doFetch,
    cursor: cursorRef.current,
    reset,
    prepend,
    updateItem,
    removeItem,
  } as const;
}

export default useInfiniteScroll;
