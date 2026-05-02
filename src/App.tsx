import React, { Suspense, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { User } from './types';
import { useAuth } from './contexts/AuthContext.context';
import { AuthProvider } from './contexts/AuthProvider';
import { ThemeProvider } from './contexts/ThemeProvider';
import { LanguageProvider } from './i18n/context/LanguageProvider';
import { ChatHistoryProvider } from './contexts/ChatHistoryProvider';
import { useSocket } from './hooks/useSocket';
import { useSocketInvalidation } from './hooks/useSocketInvalidation';
import useRealisticTimeTracker from './hooks/useRealisticTimeTracker';
import { NavigationProvider } from './contexts/NavigationProvider';
import PageTransition from './components/common/PageTransition';
// import useSmartPreloader from './hooks/useSmartPreloader';
import { PageSkeleton } from './components/common/Skeletons';
import { PerformanceProvider } from './contexts/PerformanceProvider';
import { AdaptivePerformanceProvider } from './contexts/AdaptivePerformanceProvider';
import { registerSW } from './utils/serviceWorker';
import { ToastProvider } from './contexts/ToastProvider';
import ToastContainer from './components/ui/Toast';
import VerificationBanner from './components/Layout/VerificationBanner';

// Lazy load components for code splitting and better performance
const Landing = React.lazy(() => import('./components/Landing'));
const Login = React.lazy(() => import('./components/Auth/Login'));
const Signup = React.lazy(() => import('./components/Auth/Signup'));
const ForgotPassword = React.lazy(() => import('./components/Auth/ForgotPassword'));
const Onboarding = React.lazy(() => import('./components/pages/Onboarding'));
const Dashboard = React.lazy(() => import('./components/Dashboard'));
const UserProfile = React.lazy(() => import('./components/pages/UserProfile'));
const MeetingRoomPage = React.lazy(() => import('./components/pages/Room'));
const SessionMeetingBridge = React.lazy(() => import('./components/meeting/SessionMeetingBridge'));
const NotFound = React.lazy(() => import('./components/pages/NotFound'));

// Public SEO Pages
const StudyPartnerMatching = React.lazy(() => import('@/components/pages/public/StudyPartnerMatching'));
const AIPartnerAssistant = React.lazy(() => import('@/components/pages/public/AIPartnerAssistant'));
const OnlineStudyRooms = React.lazy(() => import('@/components/pages/public/OnlineStudyRooms'));
const GroupStudySessions = React.lazy(() => import('@/components/pages/public/GroupStudySessions'));
const HowItWorks = React.lazy(() => import('@/components/pages/public/HowItWorks'));
const StudyNestFeatures = React.lazy(() => import('@/components/pages/public/StudyNestFeatures'));
const UniversityStudents = React.lazy(() => import('@/components/pages/public/UniversityStudents'));
const StudyResources = React.lazy(() => import('@/components/pages/public/StudyResources'));

// Deep Link Landing Pages
const SessionLanding = React.lazy(() => import('./components/pages/SessionLanding.tsx'));
const NoteLanding = React.lazy(() => import('./components/pages/NoteLanding.tsx'));

// Helper for short link redirects (/s/:id, /n/:id)
const ShortLinkRedirect: React.FC<{ target: 'sessions' | 'notes' }> = ({ target }) => {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/${target}/${id}`} replace={true} />;
};

// Skeleton-based loading component
const PageLoader: React.FC = () => <PageSkeleton rows={6} />;

// Socket connection component (must be inside AuthProvider)
const SocketConnection: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useSocket(); // Initialize socket connection based on auth state
  useSocketInvalidation(); // Wire socket events to React Query invalidation
  return <>{children}</>;
};

// Study-time tracker: accumulates minutes on all authenticated pages.
const StudyTimeTracker: React.FC = () => {
  const { user, updateUser } = useAuth();
  const location = useLocation();

  const source =
    location.search.includes('tab=ai-assistant') ? 'ai' :
      location.pathname.startsWith('/meeting') || location.pathname.includes('/room') ? 'meeting' :
        location.pathname.includes('sessions') ? 'session' :
          location.search.includes('tab=notes') ? 'notes' :
            'app';

  useRealisticTimeTracker(
    (data) => {
      if (!user) return;
      const next: Partial<User> = {
        streak: data.currentStreak,
        studyHours: typeof data.totalHours === 'number' ? Math.floor(data.totalHours) : user.studyHours,
      };
      if (next.streak !== user.streak || next.studyHours !== user.studyHours) {
        updateUser(next);
      }
    },
    source
  );
  return null;
};

const Protect: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading, refreshUser } = useAuth();
  const location = useLocation();
  const didRefresh = useRef(false);

  useEffect(() => {
    // Only refresh if we have a user but onboarding status is unknown, 
    // and we haven't already attempted a refresh this mount.
    if (user && typeof user.isOnboarded !== 'boolean' && !didRefresh.current) {
      didRefresh.current = true;
      refreshUser();
    }
  }, [user, refreshUser]);

  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;

  if (typeof user.isOnboarded !== 'boolean') {
    return <PageLoader />;
  }

  console.log('[Protect] user.isOnboarded resolved:', user.isOnboarded);
  if (user.isOnboarded === false && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
};

const App: React.FC = () => {
  // Remove useSmartPreloader to fix React hooks error - can be re-added later
  React.useEffect(() => { registerSW(); }, []);
  const navigate = useNavigate();
  const location = useLocation();
  // Restore last in-app path on first mount to prevent unwanted redirect to dashboard/root
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('nav.currPath');
      // Only restore if we landed on root, to avoid overriding deep links on refresh
      if (
        location.pathname === '/' &&
        saved &&
        saved !== '/' &&
        saved !== '/login' &&
        saved !== '/signup'
      ) {
        navigate(saved, { replace: true });
      }
    } catch { /* noop */ }
    // run once on mount
  }, [location.pathname, navigate]);
  return (
    <AdaptivePerformanceProvider>
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <AuthProvider>
              <ChatHistoryProvider>
                <SocketConnection>
                  <NavigationProvider>
                    <PerformanceProvider>
                      <StudyTimeTracker />
                      <ToastContainer />
                      <VerificationBanner />
                      <Suspense fallback={<PageLoader />}>
                        <PageTransition>
                          <Routes>
                            <Route path="/" element={<Landing />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/signup" element={<Signup />} />
                            <Route path="/forgot-password" element={<ForgotPassword />} />
                            <Route path="/onboarding" element={<Onboarding />} />

                            {/* Public SEO Routes */}
                            <Route path="/study-partner-matching" element={<StudyPartnerMatching />} />
                            <Route path="/ai-study-assistant" element={<AIPartnerAssistant />} />
                            <Route path="/online-study-rooms" element={<OnlineStudyRooms />} />
                            <Route path="/group-study-sessions" element={<GroupStudySessions />} />
                            <Route path="/how-it-works" element={<HowItWorks />} />
                            <Route path="/features" element={<StudyNestFeatures />} />
                            <Route path="/university-students" element={<UniversityStudents />} />
                            <Route path="/resources" element={<StudyResources />} />

                            <Route path="/dashboard" element={<Protect><Dashboard /></Protect>} />
                            <Route path="/profile/:userId" element={<Protect><UserProfile /></Protect>} />
                            <Route path="/@:userId" element={<Protect><UserProfile /></Protect>} />
                            <Route path="/bookmarks" element={<Protect><Navigate to="/dashboard?tab=bookmarks" replace /></Protect>} />
                            <Route path="/activity" element={<Protect><Navigate to="/dashboard?tab=activity" replace /></Protect>} />
                            <Route path="/notifications" element={<Protect><Navigate to="/dashboard?tab=notifications" replace /></Protect>} />
                            <Route path="/sessions/:sessionId/room" element={<Protect><SessionMeetingBridge /></Protect>} />
                            <Route path="/sessions/:sessionId" element={<SessionLanding />} />
                            <Route path="/s/:id" element={<ShortLinkRedirect target="sessions" />} />
                            <Route path="/notes/:noteId" element={<NoteLanding />} />
                            <Route path="/n/:id" element={<ShortLinkRedirect target="notes" />} />
                            <Route path="/meeting/:meetingId" element={<Protect><MeetingRoomPage /></Protect>} />
                            <Route path="*" element={<NotFound />} />
                          </Routes>
                        </PageTransition>
                      </Suspense>
                    </PerformanceProvider>
                  </NavigationProvider>
                </SocketConnection>
              </ChatHistoryProvider>
            </AuthProvider>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </AdaptivePerformanceProvider>
  );
};

export default App;