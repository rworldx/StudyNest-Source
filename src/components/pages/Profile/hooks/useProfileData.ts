import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cloudinary } from '@cloudinary/url-gen';
import { fill } from '@cloudinary/url-gen/actions/resize';
import { focusOn } from '@cloudinary/url-gen/qualifiers/gravity';
import { FocusOn } from '@cloudinary/url-gen/qualifiers/focusOn';
import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useScrollPersistence } from '../../../../contexts/NavigationContext';
import { useSocketConnected } from '../../../../hooks/useSocketConnected';
import { usePartnerRequests, useRespondToPartnerRequest } from '../../../../hooks/usePartnerRequests';
import { usePartners } from '../../../../hooks/usePartners';
import { usePartnerSync } from '../../../../hooks/usePartnerSync';
import apiService from '../../../../services/api';
import { countryNames } from '../../../../data/countryNames';
import { User as AppUser, PartnerRequest } from '../../../../types';
import { PREFERRED_COUNTRY_CODES } from '../types';

export function useProfileData(viewingUserId?: string) {
  const orderedCountryNames = useMemo(() => {
    const byCode = new Map(countryNames.map(c => [c.code, c]));
    const seen = new Set<string>();
    const preferred = PREFERRED_COUNTRY_CODES
      .map(code => byCode.get(code))
      .filter(Boolean) as typeof countryNames;
    preferred.forEach(c => seen.add(c.code));
    const rest = countryNames.filter(c => !seen.has(c.code)).sort((a, b) => a.name.localeCompare(b.name));
    return [...preferred, ...rest];
  }, []);

  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  useScrollPersistence(`/profile/${viewingUserId || 'me'}`);
  const isSocketConnected = useSocketConnected();

  const [activeTab, setActiveTab] = useState('profile');
  const { partners = [], count: partnerCount = 0, isLoading: isPartnersLoading } = usePartners();
  const { refreshPartnerState } = usePartnerSync();

  // Fetch other user's profile when viewing someone else
  const [viewingUser, setViewingUser] = useState<AppUser | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!viewingUserId) {
        setViewingUser(null);
        return;
      }
      try {
        const u = await apiService.getUserById(viewingUserId);
        if (!cancelled) setViewingUser(u as AppUser);
      } catch {
        if (!cancelled) setViewingUser(null);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [viewingUserId]);

  const currentUser: AppUser = (viewingUser as AppUser) || (user as AppUser) || {} as AppUser;
  const isOwnProfile = !viewingUserId;

  // Cloudinary avatar builder
  const cld = useMemo(() => new Cloudinary({ cloud: { cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '' } }), []);

  const buildAvatar = (publicId?: string | null) => {
    if (publicId && cld?.image) {
      const img = cld.image(publicId).format('auto').quality('auto');
      img.resize(fill().width(300).height(300).gravity(focusOn(FocusOn.face())));
      return img;
    }
    return null;
  };

  // Weekly usage (Sat..Fri) for own profile chart
  const [minutesSatToFri, setMinutesSatToFri] = useState<number[] | null>(null);
  useEffect(() => {
    let alive = true;
    const fetchWeekly = async () => {
      let updated = false;
      const baseline = (): number[] => [60, 45, 75, 35, 55, 40, 25];

      const updateIfChanged = (next: number[]) => {
        setMinutesSatToFri(prev => {
          if (prev && JSON.stringify(prev) === JSON.stringify(next)) return prev;
          return next;
        });
      };

      const urlParams = new URLSearchParams(window.location.search);
      const forceZeroNow = urlParams.get('weeklyZeroNow') === '1';
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const token = localStorage.getItem('studynest_token');
        let resp: { dailyStudyMinutes?: Record<string, number> } | null = null;
        if (token) {
          try { await apiService.tickStreak(0, tz); } catch { /* ignore */ }
          try { resp = await apiService.getWeeklyActivity(); } catch { /* ignore */ }
        }

        if (!alive) return;

        if (resp && Object.values(resp.dailyStudyMinutes || {}).some((v) => Number(v) > 0)) {
          const dayFields = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
          const mins = dayFields.map((d) => Number(resp.dailyStudyMinutes?.[d] || 0));
          if (forceZeroNow) {
            updateIfChanged([0, 0, 0, 0, 0, 0, 0]);
          } else {
            const allZero = mins.every((v) => v === 0);
            updateIfChanged(allZero ? baseline() : mins);
          }
          updated = true;
          return;
        }
        // Fallback: ISO Mon..Sun → Sat..Fri mapping from sessions
        try {
          const fallback = await apiService.getMySessionsActivity(1);
          const iso = fallback.dailyMinutesISO || [0, 0, 0, 0, 0, 0, 0];
          const mapped = [iso[5] || 0, iso[6] || 0, iso[0] || 0, iso[1] || 0, iso[2] || 0, iso[3] || 0, iso[4] || 0];
          if (alive) {
            if (forceZeroNow) {
              updateIfChanged([0, 0, 0, 0, 0, 0, 0]);
            } else {
              const allZero = mapped.every((v) => v === 0);
              updateIfChanged(allZero ? baseline() : mapped);
            }
            updated = true;
          }
        } catch {
          if (alive) {
            updateIfChanged(forceZeroNow ? [0, 0, 0, 0, 0, 0, 0] : baseline());
            updated = true;
          }
        }
      } catch { /* ignore */ }
      if (alive && !updated) {
        updateIfChanged(forceZeroNow ? [0, 0, 0, 0, 0, 0, 0] : baseline());
      }
    };
    if (isOwnProfile) {
      fetchWeekly();
      const id = window.setInterval(fetchWeekly, 60000);
      return () => { alive = false; window.clearInterval(id); };
    }
    return () => { alive = false; };
  }, [isOwnProfile]);

  const isPrivateView = Boolean(viewingUserId && currentUser?.isPrivate && !isOwnProfile);

  // Partner requests
  const { data: partnerRequestsData, isLoading: isRequestsLoading } = usePartnerRequests();
  const partnerRequests = useMemo(() => {
    const rawRequests = partnerRequestsData || [];
    const m = new Map<string, PartnerRequest>();
    for (const r of rawRequests) {
      const key = r.id || `${r.senderId}:${r.receiverId}:${r.timestamp}`;
      if (!m.has(key)) m.set(key, r);
    }
    return Array.from(m.values());
  }, [partnerRequestsData]);
  const { mutateAsync: respondToPartnerRequest } = useRespondToPartnerRequest();
  const [actingRequestId, setActingRequestId] = useState<string | null>(null);
  const [sendStatus, setSendStatus] = useState<'idle' | 'pending' | 'sent' | 'error'>('idle');

  const handleAcceptRequest = async (requestId: string) => {
    setActingRequestId(requestId);
    try {
      const res = await respondToPartnerRequest({ requestId, action: 'accept' });
      await refreshPartnerState();
      const convId = res?.data?.conversationId || res?.conversationId;
      if (convId) {
        navigate(`/dashboard?tab=messages&chat=${convId}`);
      } else {
        navigate('/dashboard?tab=messages');
      }
    } catch (error) {
      console.error('Error accepting request:', error);
    } finally {
      setActingRequestId(null);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    setActingRequestId(requestId);
    try {
      await respondToPartnerRequest({ requestId, action: 'reject' });
      await refreshPartnerState();
    } catch (error) {
      console.error('Error rejecting request:', error);
    } finally {
      setActingRequestId(null);
    }
  };

  return {
    user, updateUser, t, navigate, isSocketConnected,
    currentUser, isOwnProfile, isPrivateView, viewingUser,
    activeTab, setActiveTab,
    partners, partnerCount, isPartnersLoading,
    partnerRequests, isRequestsLoading,
    actingRequestId, sendStatus, setSendStatus,
    handleAcceptRequest, handleRejectRequest,
    minutesSatToFri,
    buildAvatar, orderedCountryNames,
  };
}
