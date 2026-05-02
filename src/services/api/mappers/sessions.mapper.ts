import type { StudySession, SessionParticipant } from '../../../types';
import type { BackendUser, BackendSession } from '../types/backend';
import { safeParseStartAt, getSessionStatusUI, parseDurationToMinutes } from '../../../utils/sessionUtils';

export function transformSession(session: BackendSession): StudySession {
  // 1. Unified Creator (Host)
  const creatorRaw = session.creator || session.host || null;
  const creator = (typeof creatorRaw === 'object' && creatorRaw !== null) ? {
    id: (creatorRaw as BackendUser)._id || (creatorRaw as BackendUser).id || '',
    username: (creatorRaw as BackendUser).username || 'Anonymous',
    nickname: (creatorRaw as BackendUser).nickname || (creatorRaw as BackendUser).name || (creatorRaw as BackendUser).username || 'Anonymous',
    profileImage: (creatorRaw as BackendUser).profileImage || (creatorRaw as BackendUser).avatar
  } : null;

  // 2. Robust Participants (Keep as objects to track leftAt)
  const participantsRaw = Array.isArray(session.participants) ? session.participants : [];
  const participants: SessionParticipant[] = participantsRaw.map((p) => {
    if (typeof p === 'object' && p !== null && 'user' in p) {
      const pObj = p as { user: string | BackendUser; joinedAt?: string | null; leftAt?: string | null };
      return {
        user: typeof pObj.user === 'object' ? ((pObj.user as BackendUser)._id || (pObj.user as BackendUser).id || '') : (pObj.user || ''),
        joinedAt: pObj.joinedAt || undefined,
        leftAt: pObj.leftAt || undefined,
      };
    }
    return { user: p as string };
  });

  // 3. Type Normalization (CRITICAL FIX)
  const rawType = String(session.type || 'public');
  const type =
    rawType === 'partner' ? 'partners'
    : rawType === 'private' ? 'specific'
    : (rawType === 'public' || rawType === 'partners' || rawType === 'specific')
      ? rawType
      : 'public';
  const typeMapped = type as StudySession['type'];

  // 4. Robust Timing and ISO standard
  const startAt = safeParseStartAt(session);
  const durationMinutes = parseDurationToMinutes(session.durationMinutes ?? session.duration);

  const scheduledFor = (startAt
    ? startAt.toISOString()
    : (session.scheduledFor || session.startTime)) as string;

  // 5. Dynamic Status
  const { status: uiStatus, dateError } = getSessionStatusUI({
    scheduledFor,
    durationMinutes
  });

  let finalStatus: StudySession['status'] = 'scheduled';
  if (uiStatus === 'active') finalStatus = 'active';
  else if (uiStatus === 'past') finalStatus = 'completed';

  if (session.status === 'cancelled') finalStatus = 'cancelled';
  if (session.status === 'completed' || session.isCompleted) finalStatus = 'completed';

  // Legacy string fallbacks
  const dateStr = startAt ? startAt.toISOString().split('T')[0] : '';
  const timeStr = startAt ? startAt.toTimeString().slice(0, 5) : '';
  const durationStr = `${String(Math.floor(durationMinutes / 60)).padStart(2, '0')}:${String(durationMinutes % 60).padStart(2, '0')}:00`;

  return {
    id: (session._id as string) || (session.id as string),
    title: session.title || '',
    subject: session.subject || 'Other',
    description: session.description || '',
    type: typeMapped,
    date: dateStr,
    time: timeStr,
    duration: durationStr,
    scheduledFor,
    durationMinutes,
    creator: creator as unknown as StudySession['creator'],
    host: creator ? {
      id: creator.id,
      name: creator.nickname,
      avatar: creator.profileImage
    } : { id: '', name: 'Unknown' },
    participants,
    maxParticipants: session.maxParticipants || 50,
    status: finalStatus,
    dateError,
    tags: session.tags || [],
    isActive: !!session.isActive || uiStatus === 'active',
    sessionLink: session.sessionLink,
    requirements: session.requirements || [],
    materials: session.materials || [],
  };
}
