import React, { useEffect, useMemo, useState } from 'react';
import { AdaptivePerformanceContext, AdaptiveSettings, defaultSettings } from './AdaptivePerformanceContext.context';

export const AdaptivePerformanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adaptiveSettings, setAdaptiveSettings] = useState<AdaptiveSettings>(defaultSettings);

  useEffect(() => {
    // Narrow navigator type for connection and memory
    const nav = navigator as Navigator & { 
      connection?: { effectiveType?: string };
      deviceMemory?: number;
    };
    const connection = nav.connection;
    const memory = nav.deviceMemory;

    if (connection?.effectiveType === '2g') {
      setAdaptiveSettings((prev) => ({
        ...prev,
        imageQuality: 'low',
        cacheAggression: 'high',
        virtualizeThreshold: 20,
      }));
    }

    if (typeof memory === 'number' && memory < 4) {
      setAdaptiveSettings((prev) => ({
        ...prev,
        virtualizeThreshold: 30,
        predictiveLoading: false,
      }));
    }
  }, []);

  const value = useMemo(() => adaptiveSettings, [adaptiveSettings]);

  return (
    <AdaptivePerformanceContext.Provider value={value}>
      {children}
    </AdaptivePerformanceContext.Provider>
  );
};
