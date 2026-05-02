import { useCallback, useEffect } from 'react';
import { usePerformance } from '../contexts/PerformanceContext';

export const usePagePerformance = (pageName: string) => {
  const { trackAction, cacheGet, cacheSet, instantUpdate } = usePerformance();

  useEffect(() => {
    trackAction(`navigate_${pageName}`);
  }, [pageName, trackAction]);

  const getCachedData = useCallback(async <T,>(key: string, fetcher: () => Promise<T>): Promise<T> => {
    const cacheKey = `${pageName}_${key}`;
    try {
      const cached = await cacheGet(cacheKey);
      if (typeof cached !== 'undefined') return cached as T;
    } catch {
      // Ignore cache retrieval errors
    }
    const data = await fetcher();
    try { await cacheSet(cacheKey, data); } catch {
      // Ignore cache set errors
    }
    return data;
  }, [cacheGet, cacheSet, pageName]);

  return { trackAction, getCachedData, instantUpdate } as const;
};

export default usePagePerformance;


