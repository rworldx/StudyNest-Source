import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { apiService } from '../../../../services/api';
import { User } from '../../../../types';
import { useInfiniteScroll } from '../../../../hooks/useInfiniteScroll';
import { countryNames } from '../../../../data/countryNames';
import { useScrollPersistence, usePageStatePersistence } from '../../../../contexts/NavigationContext';
import usePagePerformance from '../../../../hooks/usePagePerformance';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import { useSendPartnerRequest } from '../../../../hooks/usePartnerRequests';
import { DEFAULT_FILTERS, type Filters } from '../types';

export function usePartnerDiscovery() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { getCachedData } = usePagePerformance('partners');
  const { mutateAsync: sendPartnerRequest } = useSendPartnerRequest();
  const { requireVerified } = useRestrictedAction();

  // State
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [viewingUsername, setViewingUsername] = useState<string | null>(null);
  const [error] = useState<Error | null>(null);

  useScrollPersistence('/partners');

  const [filters, setFilters] = useState<Filters>({
    subjects: [],
    level: '',
    studyStyle: '',
    availability: { day: '', time: '' },
    isOnline: null,
    country: '',
  });

  // Hydrate from persisted page state
  const [getPartnersState, setPartnersState] = usePageStatePersistence('find_partners', {
    searchTerm: '',
    filters: DEFAULT_FILTERS,
  });

  useEffect(() => {
    const s = getPartnersState();
    setTimeout(() => {
      if (s?.searchTerm) setSearchTerm(s.searchTerm);
      if (s?.filters) setFilters(s.filters as Filters);
    }, 0);
  }, [getPartnersState]);

  // Infinite discovery loader
  const fetchDiscover = useCallback(async ({ cursor, limit }: { cursor?: string | null; limit?: number }) => {
    const keyFilters = { ...filters, subjects: [...filters.subjects].sort() };
    const key = `discover_${cursor || 'first'}_${limit || 20}_${JSON.stringify(keyFilters)}`;
    const { partners, pagination } = await getCachedData(key, async () => (await apiService.discoverPartners({
      limit,
      cursor: cursor || undefined,
      subjects: filters.subjects.length > 0 ? filters.subjects : undefined,
      learningStyle: filters.studyStyle || undefined,
      level: filters.level || undefined,
      online: filters.isOnline === null ? undefined : (filters.isOnline ? '1' : '0'),
      day: filters.availability?.day || undefined,
      time: filters.availability?.time || undefined,
      country: filters.country || undefined,
      institution: undefined,
      page: undefined,
    })));
    const normalized: User[] = (partners as (Partial<User> & { _id?: string; name?: string; learningStyle?: string })[]).map((p) => ({
      id: p._id || p.id || '',
      username: p.username || '',
      nickname: p.nickname || p.name || p.username || '',
      profileImage: p.profileImage,
      avatar: p.avatar || p.profileImage,
      bio: p.bio || '',
      subjects: Array.isArray(p.subjects) ? p.subjects : [],
      level: p.level || '',
      studyStyle: p.studyStyle || p.learningStyle || '',
      isOnline: !!p.isOnline,
      location: typeof p.location === 'object' ? p.location : { country: p.country || '', city: '' },
      country: p.country || (typeof p.location === 'object' ? p.location?.country : '') || '',
      university: p.university || p.institution || '',
      institution: p.institution || '',
      accountType: (p.accountType as "public" | "private" | "partners") || (p.preferences?.privacy?.profileVisibility === 'public' ? 'public' : 'private'),
      relationshipStatus: p.relationshipStatus,
      matchPercentage: p.matchPercentage,
    }));
    const nextCursor = pagination?.nextCursor ?? null;
    const hasMore = Boolean(pagination?.hasMore ?? (partners.length >= (limit || 20)));
    
    // Architectural safety: exclude current user from API results to prevent duplicates
    // since the frontend prepends the 'Self' card manually via displayedUsers.
    const filtered = normalized.filter(u => String(u.id) !== String(user?.id));
    
    return { data: filtered, pagination: { nextCursor, hasMore } };
  }, [filters, getCachedData, user?.id]);

  const { data: users, loading: isLoading, loadMoreRef, hasMore, reset } = useInfiniteScroll<User>(fetchDiscover, 20, 'discover');

  const resetFilters = useCallback(() => {
    setSearchTerm('');
    setFilters(DEFAULT_FILTERS);
    reset();
  }, [reset]);

  // Persist state on change
  useEffect(() => {
    setPartnersState({ searchTerm, filters });
  }, [searchTerm, filters, setPartnersState]);

  // 150ms skeleton delay to prevent flicker on fast loads
  const [showGridSkeleton, setShowGridSkeleton] = useState(false);
  const skeletonTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (skeletonTimerRef.current) clearTimeout(skeletonTimerRef.current);
    if (isLoading && users.length === 0) {
      skeletonTimerRef.current = setTimeout(() => setShowGridSkeleton(true), 150);
    } else {
      setShowGridSkeleton(false);
    }
    return () => { if (skeletonTimerRef.current) clearTimeout(skeletonTimerRef.current); };
  }, [isLoading, users.length]);

  // Ordered country list
  const orderedCountryNames = useMemo(() => {
    const preferredCountryCodes = [
      'OM', 'AE', 'SA', 'QA', 'BH', 'KW', 'PS', 'JO', 'IQ', 'SY', 'LB', 'YE', 'EG', 'SD', 'LY', 'DZ', 'TN', 'MA', 'MR', 'SO', 'DJ', 'PK', 'IN', 'BD', 'US', 'GB', 'AU', 'CN', 'JP', 'KR', 'PH', 'RU', 'DE', 'FR', 'ES', 'TR'
    ];
    const byCode = new Map(countryNames.map(c => [c.code, c]));
    const seen = new Set<string>();
    const preferred = preferredCountryCodes
      .map(code => byCode.get(code))
      .filter(Boolean) as typeof countryNames;
    preferred.forEach(c => seen.add(c.code));
    const rest = countryNames.filter(c => !seen.has(c.code)).sort((a, b) => a.name.localeCompare(b.name));
    return [...preferred, ...rest];
  }, []);

  // Client-side search (username + nickname only)
  const searchedUsers = useMemo(() => {
    const q = (searchTerm || '').trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const nick = (u?.nickname || '').toString();
      const uname = (u?.username || '').toString();
      if (!nick && !uname) return false;
      return nick.toLowerCase().includes(q) || uname.toLowerCase().includes(q);
    });
  }, [users, searchTerm]);

  // Client-side filter matching (used only for "self" card injection)
  const userMatchesFiltersAndSearch = useCallback((candidate: User): boolean => {
    if (filters.subjects?.length) {
      const candSubsArr: string[] = Array.isArray(candidate.subjects) ? candidate.subjects : [];
      if (candSubsArr.length === 0) return false;
      const hasSubject = filters.subjects.some((s) =>
        candSubsArr.some((cs) => String(cs).toLowerCase().includes(String(s).toLowerCase()))
      );
      if (!hasSubject) return false;
    }
    const candLevel = candidate.level;
    if (filters.level) {
      if (!candLevel) return false;
      if (String(candLevel).toLowerCase() !== String(filters.level).toLowerCase()) return false;
    }
    const candStyle = candidate.studyStyle;
    if (filters.studyStyle) {
      if (!candStyle) return false;
      if (String(candStyle).toLowerCase() !== String(filters.studyStyle).toLowerCase()) return false;
    }
    if (filters.isOnline !== null) {
      const candOnline = candidate.isOnline;
      if (typeof candOnline !== 'boolean') return false;
      if (candOnline !== filters.isOnline) return false;
    }
    if (filters.availability?.day) {
      const ok = (candidate.availableTimes || []).some((slot) => slot.day === filters.availability.day && (!filters.availability.time || (slot.startTime <= filters.availability.time && slot.endTime >= filters.availability.time)));
      if (!ok) return false;
    }
    if (filters.country) {
      const candCountry = typeof candidate.location === 'object' ? candidate.location?.country : candidate.country;
      if (!candCountry) return false;
      if (String(candCountry).toLowerCase() !== String(filters.country).toLowerCase()) return false;
    }
    if (searchTerm.trim()) {
      const s = searchTerm.toLowerCase();
      const hay = [candidate.nickname, candidate.username, candidate.bio, ...(candidate.subjects || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  }, [filters, searchTerm]);

  // Build display list (inject self card at top if matching)
  const displayedUsers = useMemo(() => {
    const sorted = searchedUsers;
    if (user) {
      const me = { ...user, matchPercentage: 100 } as User;
      if (userMatchesFiltersAndSearch(me)) {
        return [me, ...sorted];
      }
    }
    return sorted;
  }, [searchedUsers, user, userMatchesFiltersAndSearch]);

  // Filter update (resets infinite scroll)
  const updateFilter = useCallback(<K extends keyof Filters>(
    key: K,
    value: Filters[K]
  ) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    reset();
  }, [reset]);

  // Partner actions
  const handlePartnerAction = useCallback(async (targetUserId: string, action: 'request' | 'remove' | 'accept' | 'reject') => {
    if (action === 'request') {
      if (!requireVerified('addPartner')) return;
    }
    try {
      let success = false;
      switch (action) {
        case 'request':
          await sendPartnerRequest(targetUserId);
          success = true;
          break;
        case 'remove':
        case 'accept':
        case 'reject':
          success = true;
          break;
      }
      if (success) {
        reset();
      }
    } catch (error) {
      console.error(`Failed to ${action} partner:`, error);
    }
  }, [sendPartnerRequest, reset, requireVerified]);

  const isGridLoading = showGridSkeleton && isLoading && users.length === 0;

  return {
    t,
    user,
    // Search & filters
    searchTerm,
    setSearchTerm,
    showFilters,
    setShowFilters,
    filters,
    updateFilter,
    resetFilters,
    orderedCountryNames,
    // Data
    displayedUsers,
    sortedUsers: searchedUsers,
    isLoading,
    isGridLoading,
    hasMore,
    loadMoreRef,
    error,
    reset,
    // Profile slide-over
    viewingProfileId,
    setViewingProfileId,
    viewingUsername,
    setViewingUsername,
    // Actions
    handlePartnerAction,
  };
}
