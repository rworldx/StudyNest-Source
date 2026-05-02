import { useState, useEffect } from 'react';
import apiService from '../../../../services/api';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { accessCache, CACHE_DURATION } from '../utils';

interface UseMeetingAccessGateProps {
  meetingId: string | undefined;
}

export const useMeetingAccessGate = ({ meetingId }: UseMeetingAccessGateProps) => {
  const { t } = useLanguage();
  const [accessDenied, setAccessDenied] = useState<{ denied: boolean; reason?: string }>({ denied: false });
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);

  useEffect(() => {
    if (!meetingId) return;

    const checkRoomAccess = async () => {
      // Check cache first
      const cached = accessCache.get(meetingId);
      if (cached && (Date.now() - cached.timestamp < CACHE_DURATION)) {
        if (!cached.allowed) {
          setAccessDenied({ denied: true, reason: cached.reason });
        }
        setIsCheckingAccess(false);
        return;
      }

      setIsCheckingAccess(true);
      if (meetingId.startsWith('demo-')) {
        setIsCheckingAccess(false);
        return;
      }
      try {
        const result = await apiService.getMeetingAccess(meetingId);
        
        // Update cache
        accessCache.set(meetingId, { 
          allowed: !!result.allowed, 
          reason: result.reason, 
          timestamp: Date.now() 
        });

        if (!result.allowed) {
          setAccessDenied({ denied: true, reason: result.reason });
        }
      } catch (error) {
        console.error('Access check failed:', error);
        setAccessDenied({ denied: true, reason: 'unauthorized_access' });
      } finally {
        setIsCheckingAccess(false);
      }
    };

    checkRoomAccess();
  }, [meetingId, t]);

  return { accessDenied, isCheckingAccess };
};
