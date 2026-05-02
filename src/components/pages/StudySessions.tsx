import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import { StudySession } from '../../types';
import { SessionGridSkeleton } from '../common/Skeletons';
import DataRegion from '../common/DataRegion';
import MeetingRoom from '../meeting/MeetingRoom';
import { useRestrictedAction } from '../../hooks/useRestrictedAction';
import { useScrollPersistence } from '../../contexts/NavigationContext';

// Extracted Modules
import { MainSection, SubTab, CreateSessionData, SessionData } from './StudySessions/types';
import { categorizeSessions } from './StudySessions/utils/sessionCategorization';
import { useStudySessionsData } from './StudySessions/hooks/useStudySessionsData';
import { useStudySessionsRealtime } from './StudySessions/hooks/useStudySessionsRealtime';
import { useStudySessionsFiltering } from './StudySessions/hooks/useStudySessionsFiltering';
import { useStudySessionsActions } from './StudySessions/hooks/useStudySessionsActions';

// Extracted Components
import { StudySessionsHeader, StudySessionsStats, StudySessionsNavigation, StudySessionsFilters } from './StudySessions/components/StudySessionsLayout';
import { StudySessionsGrid } from './StudySessions/components/StudySessionsGrid';
import { SessionDetailsModal } from './StudySessions/components/SessionDetailsModal';
import { CreateSessionForm } from './StudySessions/components/CreateSessionForm';
import { SessionsVsRoomsModal } from './StudySessions/components/SessionsVsRoomsModal';

const StudySessions: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const { requireVerified } = useRestrictedAction();

  // Navigation State
  const [mainSection, setMainSection] = useState<MainSection>('public');
  const [subTab, setSubTab] = useState<SubTab>('active');
  useScrollPersistence(`/sessions/${mainSection}`);

  // UI State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [showTestMeetingRoom, setShowTestMeetingRoom] = useState(false);
  const [testMeetingData, setTestMeetingData] = useState<{
    meetingId: string;
    sessionData: SessionData;
  } | null>(null);
  const [selectedSessionForDetails, setSelectedSessionForDetails] = useState<StudySession | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({ subject: '', date: '' });

  // 1. Data Fetching Hook
  const { available, userSessions: userSessionsHook } = useStudySessionsData();
  const { 
    data: availableSessions = [], 
    loading: loadingAvailable, 
    hasMore: hasMoreAvail, 
    prepend: prependAvailable, 
    removeItem: removeAvailableItem, 
    updateItem: updateAvailableItem 
  } = available;

  const { 
    data: userSessions = [], 
    loading: loadingUserSessions, 
    hasMore: hasMoreUser, 
    prepend: prependUserSession, 
    removeItem: removeUserSessionItem, 
    updateItem: updateUserSessionItem 
  } = userSessionsHook;

  // 2. Realtime Synchronization Hook
  useStudySessionsRealtime({
    prependAvailable,
    updateAvailableItem,
    updateUserSessionItem,
  });

  // 3. Action Handlers Hook
  const {
    handleCreateSession,
    handleJoinSession,
    handleEnterRoom,
    handleDeleteSession,
    handleUnregister,
    handleCancelSession,
  } = useStudySessionsActions({
    user,
    requireVerified,
    prependAvailable,
    prependUserSession,
    removeAvailableItem,
    removeUserSessionItem,
    t,
  });

  // Session Creation State
  const [newSessionData, setNewSessionData] = useState<CreateSessionData>({
    title: '',
    subject: '',
    description: '',
    type: 'public',
    date: '',
    time: '',
    hours: '01',
    minutes: '00',
    seconds: '00',
    specificUsers: [] as string[]
  });

  // Auto-open create form if 'create' param is present
  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setShowCreateForm(true);
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('create');
      setSearchParams(newParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Derive different session types
  const normalizedUserSessions = ((userSessions as unknown as StudySession[]) ?? []) as StudySession[];
  
  const getHostIdHelper = (s: StudySession) =>
    s.host?.id ||
    s.creator?.id ||
    (s as { creatorId?: string }).creatorId || (s as { hostId?: string }).hostId;

  const mySessions = normalizedUserSessions.filter((s) => {
    const hostId = getHostIdHelper(s);
    return hostId && String(hostId) === String(user?.id);
  });
  
  const partnerSessions = normalizedUserSessions.filter((s) => {
    const hostId = getHostIdHelper(s);
    return hostId && String(hostId) !== String(user?.id);
  });

  const publicSessions = (availableSessions as unknown as StudySession[]).filter((s) =>
    (s.type || (s as { visibility?: string }).visibility) === 'public'
  );

  // Session Source Selection
  const sourceSessions = mainSection === 'public' ? publicSessions : (mainSection === 'partner' ? partnerSessions : mySessions);
  const categorized = categorizeSessions(sourceSessions);
  const currentSessions = subTab === 'active' ? categorized.active : (subTab === 'upcoming' ? categorized.upcoming : categorized.past);

  // 4. Filtering and Searching Hook
  const searchedSessions = useStudySessionsFiltering(currentSessions, { ...filters, type: '', status: '' }, searchTerm);

  const isLoading = (mainSection === 'my-sessions' || mainSection === 'partner') ? loadingUserSessions : loadingAvailable;
  
  const weeklyActivity = user?.weeklyActivity || [];
  const totalHoursThisWeek = weeklyActivity.reduce((sum, day) => sum + day.hours, 0);
  const daysStudied = weeklyActivity.filter(day => day.hours > 0).length;
  const publicSessionsStats = categorizeSessions(publicSessions);
  // Counts for navigation badges
  const sectionCounts = {
    public: publicSessions.length,
    partner: partnerSessions.length,
    'my-sessions': mySessions.length,
  };
  const subTabCounts = {
    active: categorized.active.length,
    upcoming: categorized.upcoming.length,
    past: categorized.past.length,
  };

  return (
    <>
      {showTestMeetingRoom && testMeetingData && (
        <MeetingRoom
          meetingId={testMeetingData.meetingId}
          sessionData={testMeetingData.sessionData}
          roomTitle="Test Meeting Room"
          isHost={true}
          onLeave={() => {
            setShowTestMeetingRoom(false);
            setTestMeetingData(null);
          }}
        />
      )}

      <div className="page-glass-wrapper">
        <StudySessionsHeader t={t} setShowInfoModal={setShowInfoModal} />

        <div className="glass-filter-bar justify-between items-center">
          <div className="flex gap-3">
            <button
              onClick={() => setShowCreateForm(true)}
              className="flex items-center px-5 py-2.5 bg-brown-600 text-white rounded-xl hover:bg-brown-700 transition-colors"
            >
              <Icon name="plus" className="h-5 w-5 mr-2" />
              {t('sessions.scheduleNewSession')}
            </button>

            <button
              onClick={() => {
                const demoSessionId = 'demo-' + Date.now();
                setTestMeetingData({ 
                  meetingId: demoSessionId, 
                  sessionData: {
                    title: 'Test Meeting Room',
                    subject: 'Technology Demo',
                    description: 'Testing the real WebRTC meeting room with voice-to-text, screen sharing, and AI assistant.',
                    date: new Date().toISOString().split('T')[0],
                    time: String(new Date().toTimeString() ?? '').split(' ')[0].slice(0, 5),
                    duration: '60',
                    type: 'public',
                    hostId: user?.id || 'demo-user',
                    host: {
                      _id: user?.id || 'demo-user',
                      username: user?.username || 'demo',
                      nickname: user?.nickname || user?.username || 'demo',
                      profileImage: user?.avatar
                    }
                  }
                });
                setShowTestMeetingRoom(true);
              }}
              className="group relative flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 dark:bg-white/5 backdrop-blur-sm border border-purple-500/30 hover:border-purple-400/50 text-purple-600 dark:text-purple-400 hover:text-purple-500 dark:hover:text-purple-300 transition-all hover:shadow-lg hover:shadow-purple-500/10"
            >
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-500/10 group-hover:bg-purple-500/20 transition-colors">
                <Icon name="video" className="h-4 w-4" />
              </div>
              <span className="font-medium text-sm">{t('sessions.testMeeting') || 'Test Meeting'}</span>
            </button>
          </div>

          <div className="hidden sm:block">
             <StudySessionsStats 
                t={t} 
                totalHoursThisWeek={totalHoursThisWeek} 
                daysStudied={daysStudied} 
                mySessionsCount={mySessions.length}
                activeLiveCount={publicSessionsStats.active.length}
                upcomingCount={publicSessionsStats.upcoming.length}
              />
          </div>
        </div>

        <div className="sm:hidden mb-6">
           <StudySessionsStats 
              t={t} 
              totalHoursThisWeek={totalHoursThisWeek} 
              daysStudied={daysStudied} 
              mySessionsCount={mySessions.length}
              activeLiveCount={publicSessionsStats.active.length}
              upcomingCount={publicSessionsStats.upcoming.length}
            />
        </div>

        <StudySessionsNavigation
          activeSection={mainSection}
          setActiveSection={setMainSection}
          activeSubTab={subTab}
          setActiveSubTab={setSubTab}
          availableSubTabs={mainSection === 'my-sessions' ? ['active', 'upcoming', 'past'] : ['active', 'upcoming']}
          sectionCounts={sectionCounts}
          subTabCounts={subTabCounts}
          t={t}
        />

        <StudySessionsFilters 
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          filters={filters}
          setFilters={setFilters}
          t={t}
        />

        <div className="mt-8">
          <DataRegion
            isLoading={isLoading && currentSessions.length === 0}
            hasData={searchedSessions.length > 0}
            skeleton={
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                <SessionGridSkeleton count={8} />
              </div>
            }
            empty={
              <div className="text-center py-20 bg-white/40 dark:bg-white/5 rounded-[2.5rem] border border-white/40 dark:border-white/10 shadow-sm">
                <div className="text-6xl mb-6">
                  {subTab === 'active' ? '🔴' : subTab === 'upcoming' ? '🟡' : '⚪'}
                </div>
                <h3 className="text-xl font-bold text-brown-900 dark:text-white mb-2">
                  {subTab === 'active' ? (mainSection === 'public' ? t('sessions.noActivePublic') : mainSection === 'partner' ? t('sessions.noActivePartner') : t('sessions.noActiveMine')) :
                   subTab === 'upcoming' ? (mainSection === 'public' ? t('sessions.noUpcomingPublic') : mainSection === 'partner' ? t('sessions.noUpcomingPartner') : t('sessions.noUpcomingMine')) : 
                   t('sessions.noPast')}
                </h3>
                <p className="text-brown-600 dark:text-brown-400 mb-8 max-w-sm mx-auto font-medium">
                  {subTab === 'active' ? t('sessions.noActiveSubtext') : subTab === 'upcoming' ? t('sessions.noUpcomingSubtext') : t('sessions.noPastSubtext')}
                </p>
                {mainSection === 'my-sessions' && (
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className="px-8 py-3 bg-brown-600 text-white rounded-2xl font-bold hover:bg-brown-700 transition-all shadow-lg active:scale-95"
                  >
                    📚 {t('sessions.createNewSession')}
                  </button>
                )}
              </div>
            }
          >
            <StudySessionsGrid 
              sessions={searchedSessions}
              loading={isLoading}
              hasMore={mainSection === 'my-sessions' || mainSection === 'partner' ? hasMoreUser : hasMoreAvail}
              loadMore={(mainSection === 'my-sessions' || mainSection === 'partner') ? userSessionsHook.loadMore : available.loadMore}
              currentUserId={user?.id}
              onJoin={handleJoinSession}
              onEnterRoom={handleEnterRoom}
              onDelete={handleDeleteSession}
              onCancel={handleCancelSession}
              onUnregister={handleUnregister}
              onSelect={setSelectedSessionForDetails}
              t={t}
            />
          </DataRegion>
        </div>
      </div>

      {showCreateForm && (
        <CreateSessionForm 
          session={newSessionData}
          setSession={setNewSessionData}
          onSave={() => handleCreateSession(newSessionData, setShowCreateForm, () => {}, setNewSessionData)}
          onClose={() => setShowCreateForm(false)}
          t={t}
        />
      )}

      {selectedSessionForDetails && (
        <SessionDetailsModal
          session={selectedSessionForDetails}
          onClose={() => setSelectedSessionForDetails(null)}
          onJoin={() => handleJoinSession(selectedSessionForDetails)}
          onEnterRoom={handleEnterRoom}
          onUnregister={handleUnregister}
          onCancel={handleCancelSession}
          currentUserId={user?.id}
          t={t}
        />
      )}

      {showInfoModal && (
        <SessionsVsRoomsModal 
          onClose={() => setShowInfoModal(false)}
          t={t}
        />
      )}
    </>
  );
};

export default StudySessions;