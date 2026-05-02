import { createContext, useContext } from 'react';

export type AnyRecord = Record<string, unknown>;

export interface InstantQueueItem {
  key: string;
  value: unknown;
  syncFn: (value: unknown) => Promise<unknown> | unknown;
  timestamp: number;
}

export interface PerformanceContextValue {
  cacheGet: (key: string) => Promise<unknown | undefined>;
  cacheSet: (key: string, value: unknown) => Promise<void>;
  clearCache: () => Promise<void>;
  instantUpdate: (key: string, value: unknown, syncFn: InstantQueueItem['syncFn']) => void;
  optimisticState: AnyRecord;
  trackAction: (action: string) => void;
}

export const PerformanceContext = createContext<PerformanceContextValue | undefined>(undefined);

export const usePerformance = () => {
  const ctx = useContext(PerformanceContext);
  if (!ctx) throw new Error('usePerformance must be used within PerformanceProvider');
  return ctx;
};
