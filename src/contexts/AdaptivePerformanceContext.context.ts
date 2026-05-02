import { createContext, useContext } from 'react';

export type AdaptiveSettings = {
  virtualizeThreshold: number;
  imageQuality: 'auto' | 'low' | 'high';
  cacheAggression: 'low' | 'normal' | 'high';
  predictiveLoading: boolean;
};

export const defaultSettings: AdaptiveSettings = {
  virtualizeThreshold: 50,
  imageQuality: 'auto',
  cacheAggression: 'normal',
  predictiveLoading: true,
};

export const AdaptivePerformanceContext = createContext<AdaptiveSettings>(defaultSettings);

export const useAdaptivePerformance = () => useContext(AdaptivePerformanceContext);
