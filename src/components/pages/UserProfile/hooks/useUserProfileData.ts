import { useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiService, BackendNote } from '../../../../services/api';
import { useScrollPersistence, usePageStatePersistence } from '../../../../contexts/NavigationContext';
import { useAuth } from '../../../../contexts/AuthContext';
import { useLanguage } from '../../../../contexts/LanguageContext';
import usePagePerformance from '../../../../hooks/usePagePerformance';
import { useRestrictedAction } from '../../../../hooks/useRestrictedAction';
import { usePartnerSync } from '../../../../hooks/usePartnerSync';
import { BackendUser } from '../../../../services/api';
import { ProfileUser } from '../types';

function resolveUserId(param: string): { cleaned: string; isObjectId: boolean } {
  const cleaned = param.startsWith('@') ? decodeURIComponent(param.slice(1)) : param;
  const isObjectId = /^[a-f\d]{24}$/i.test(cleaned);
  return { cleaned, isObjectId };
}

async function resolveUserNotes(userId: string): Promise<BackendNote[]> {
  try {
    const response = await apiService.getNotes();
    const allNotes: BackendNote[] = Array.isArray(response) ? response : (response.notes || []);
    const { cleaned, isObjectId } = resolveUserId(String(userId));

    let targetUserId = cleaned;

    if (!isObjectId) {
      try {
        const results = await apiService.searchUsers({ search: cleaned, limit: 1 });
        if (Array.isArray(results) && results.length > 0) {
          targetUserId = results[0].id || results[0]._id || cleaned;
        }
      } catch {
        console.error('Failed to resolve username');
      }
    }

    return allNotes.filter((note: BackendNote) => {
      let noteAuthorId = note.userId;
      if (!noteAuthorId && note.author) {
        if (typeof note.author === 'object') {
          noteAuthorId = (note.author as { _id?: string; id?: string })._id || (note.author as { _id?: string; id?: string }).id;
        } else {
          noteAuthorId = note.author as string;
        }
      }
      return String(noteAuthorId) === String(targetUserId);
    });
  } catch {
    console.error('Failed to fetch user notes');
    return [];
  }
}

function buildMockProfile(cleaned: string): BackendUser {
  const now = new Date();
  const usernameSlug = cleaned.toLowerCase().replace(/\s+/g, '_');
  return {
    id: `mock_${usernameSlug}`,
    email: '',
    username: usernameSlug,
    nickname: cleaned,
    avatar: undefined,
    bio: '',
    subjects: [],
    level: 'intermediate',
    studyStyle: 'visual',
    availableTimes: [],
    location: { country: '', city: '' },
    isOnline: false,
    lastSeen: now,
    createdAt: now,
    university: '',
    interests: [],
    isPrivate: false,
    relationshipStatus: 'none',
    stats: { studyHours: 0, sessionsCompleted: 0, partnersConnected: 0, notesCreated: 0 },
    preferences: {
      theme: 'light',
      language: 'en',
      notifications: { email: true, push: true, partnerRequests: true, sessionReminders: true, messages: true },
      privacy: { showEmail: false, showPhone: false, showOnlineStatus: true }
    },
  } as BackendUser;
}

async function fetchProfile(userId: string): Promise<BackendUser> {
  const { cleaned, isObjectId } = resolveUserId(String(userId));
  if (!isObjectId) {
    try {
      const results = await apiService.searchUsers({ search: cleaned, limit: 1 });
      if (Array.isArray(results) && results.length > 0) {
        const resolvedId = results[0].id || results[0]._id || cleaned;
        return apiService.getUserById(resolvedId);
      }
      return buildMockProfile(cleaned);
    } catch {
      return buildMockProfile(cleaned);
    }
  }
  return apiService.getUserById(cleaned);
}

export function useUserProfileData(propUserId?: string | null, propUsername?: string | null) {
  const { userId: paramUserId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { trackAction } = usePagePerformance('profile');
  const { requireVerified } = useRestrictedAction();
  const { refreshPartnerState } = usePartnerSync();

  const userId = propUserId || propUsername || paramUserId;

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [optimisticRelationshipStatus, setOptimisticRelationshipStatus] = useState<string | null>(null);
  const [showSecondaryActions, setShowSecondaryActions] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');

  const moreButtonRef = useRef<HTMLButtonElement>(null);

  const { data: notesData } = useQuery({
    queryKey: ['userNotes', userId],
    queryFn: () => resolveUserNotes(userId!),
    enabled: !!userId,
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['userProfile', userId],
    queryFn: () => {
      if (!userId) throw new Error('No user id');
      return fetchProfile(userId);
    },
    enabled: !!userId,
  });

  useScrollPersistence('/profile');
  usePageStatePersistence('profile_page', { activeTab: 'info' });

  const profile = data as ProfileUser | undefined;
  const isSelf = !!(user && profile && user.id === profile.id);
  const isPrivateAccount = profile?.isPrivate === true;
  const currentRelationshipStatus = optimisticRelationshipStatus ?? (profile?.relationshipStatus as string | null);
  const isPartner = currentRelationshipStatus === 'accepted';
  const isBlockedByMe = currentRelationshipStatus === 'blocked_by_me';
  const canViewFullProfile = !isPrivateAccount || isPartner || isSelf;

  const userNotesCount = notesData ? notesData.length : 0;

  const showOnlineStatus = profile?.preferences?.privacy?.showOnlineStatus !== false;
  const showStudyActivity = profile?.preferences?.privacy?.showStudyActivity !== false;
  const showEmail = profile?.preferences?.privacy?.showEmail === true;
  const showPhone = profile?.preferences?.privacy?.showPhone === true;

  const handleAction = async (action: string, fn: () => Promise<unknown>) => {
    setActionLoading(action);
    if (action === 'send_request') setOptimisticRelationshipStatus('pending_sent');
    else if (action === 'cancel_request' || action === 'remove' || action === 'reject' || action === 'block') setOptimisticRelationshipStatus('none');
    else if (action === 'accept') setOptimisticRelationshipStatus('accepted');
    else if (action === 'unblock') setOptimisticRelationshipStatus('none');

    try {
      const res = await (fn() as Promise<{ data?: { conversationId?: string }; conversationId?: string }>);
      await refreshPartnerState();
      await refetch();
      if (action === 'accept') {
        const convId = res?.data?.conversationId || res?.conversationId;
        navigate(convId ? `/dashboard?tab=messages&chat=${convId}` : `/dashboard?tab=messages`);
      }
    } catch (error) {
      console.error(`${action} failed:`, error);
      setOptimisticRelationshipStatus((profile?.relationshipStatus as string) || null);
    } finally {
      setActionLoading(null);
    }
  };

  return {
    profile,
    isLoading,
    error,
    refetch,
    isSelf,
    isPrivateAccount,
    currentRelationshipStatus,
    isPartner,
    isBlockedByMe,
    canViewFullProfile,
    userNotesCount,
    showOnlineStatus,
    showStudyActivity,
    showEmail,
    showPhone,
    actionLoading,
    optimisticRelationshipStatus,
    showSecondaryActions,
    setShowSecondaryActions,
    showReportModal,
    setShowReportModal,
    reportReason,
    setReportReason,
    reportDetails,
    setReportDetails,
    moreButtonRef,
    handleAction,
    navigate,
    trackAction,
    requireVerified,
    t,
    user,
  };
}
