import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext.context';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext.context';
import Icon from './ui/Icon';
import { apiService } from '../services/api';
import { useSocketConnected } from '../hooks/useSocketConnected';
import { User } from '../types';

import Settings from './Settings';
import Home from './pages/Home';
import FindPartners from './pages/FindPartners';
import StudySessions from './pages/StudySessions';
import Messages from './pages/messages';
import AIAssistant from './pages/AIAssistant';
import Profile from './pages/Profile';
import Notes from './pages/Notes';
import Bookmarks from './pages/Bookmarks';
import Activity from './pages/Activity';
import Notifications from './pages/Notifications';

import Sidebar from './Sidebar';
import NotificationsDropdown from './NotificationsDropdown';
import SEO from './common/SEO';

const Dashboard: React.FC = () => {
  const { user, isLoading } = useAuth();
  const { isDark } = useTheme();
  const { t } = useLanguage();
  const isSocketConnected = useSocketConnected();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('home');
  const [showSidebar, setShowSidebar] = useState(false);
  const [showStreakInfo, setShowStreakInfo] = useState(false);
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);

  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get('tab');
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [location.search]);

  // Check and potentially reset streak on every app load
  const { updateUser } = useAuth();
  useEffect(() => {
    if (!user) return;
    apiService.checkStreak().then((data) => {
      if (data.wasReset || data.currentStreak !== user.streak) {
        updateUser({ streak: data.currentStreak } as Partial<User>);
      }
    }).catch(() => {/* non-critical */ });
  }, [user, updateUser]);

  const navRef = useRef<HTMLElement>(null);

  // Auto-measure bottom nav height for reliable mobile padding
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;

    const apply = () => {
      // Get the bounding box of the navbar
      const rect = el.getBoundingClientRect();
      const h = rect.height;
      // Add a tiny buffer (+8px) to let content clear the shadow/glow comfortably
      document.documentElement.style.setProperty('--sn-bottom-nav-h', `${Math.ceil(h) + 8}px`);
    };

    apply();
    // Use ResizeObserver for dynamic height updates (e.g. font size changes, orientation shifts)
    const ro = new ResizeObserver(apply);
    ro.observe(el);

    window.addEventListener('resize', apply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, []);

  // Simple loading state while checking auth (no skeleton to avoid mismatch)
  if (isLoading) {
    return (
      <div className="min-h-screen bg-brown-50 dark:bg-brown-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-brown-200 dark:border-brown-700 border-t-brown-600 dark:border-t-brown-400 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-brown-600 dark:text-brown-400 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  // Show login prompt if no user (shouldn't happen with routing but safety check)
  if (!user) {
    return (
      <div className="min-h-screen bg-brown-50 dark:bg-brown-900 flex items-center justify-center">
        <div className="text-center">
          <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="StudyNest Logo" className="h-12 w-12 object-contain mx-auto mb-4" />
          <p className="text-brown-600 dark:text-brown-400 mb-4">Please log in to continue</p>
          <a href="/" className="text-brown-600 dark:text-brown-400 hover:underline">
            Go to Login
          </a>
        </div>
      </div>
    );
  }

  // Global ticker moved to App-level to ensure tracking across all routes

  // No reset: total hours are cumulative since account creation

  const menuItems = [
    { id: 'home', label: t('nav.home'), icon: 'home' as const },
    { id: 'find-partners', label: t('nav.findPartners'), icon: 'users' as const },
    { id: 'study-sessions', label: t('nav.studySessions'), icon: 'calendar' as const },
    { id: 'messages', label: t('nav.messages'), icon: 'chat' as const },
    { id: 'ai-assistant', label: t('nav.aiAssistant'), icon: 'brain' as const }
  ];

  const renderContent = () => {
    if (currentRoomId) {
      // Navigate to the meeting room route instead of rendering inline
      navigate(`/meeting/${currentRoomId}`);
      setCurrentRoomId(null);
    }

    switch (activeTab) {
      case 'home':
        return <Home />;
      case 'find-partners':
        return <FindPartners />;
      case 'study-sessions':
        return <StudySessions />;
      case 'messages':
        return <Messages />;
      case 'ai-assistant':
        return <AIAssistant />;
      case 'settings':
        return <Settings />;
      case 'profile':
        return <Profile />;
      case 'notes':
        return <Notes />;
      case 'bookmarks':
        return <Bookmarks />;
      case 'activity':
        return <Activity />;
      case 'notifications':
        return <Notifications />;
      default:
        return <Home />;
    }
  };

  const getTabLabel = (id: string) => {
    const item = menuItems.find(i => i.id === id);
    if (item) return item.label;

    switch (id) {
      case 'settings': return t('nav.settings');
      case 'profile': return t('nav.profile');
      case 'notes': return t('nav.notes');
      case 'bookmarks': return t('nav.bookmarks');
      case 'notifications': return t('nav.notifications');
      case 'activity': return t('nav.activity');
      default: return t('nav.home');
    }
  };

  return (
    <div className="min-h-screen bg-brown-50 dark:bg-brown-900">
      <SEO title={getTabLabel(activeTab)} />
      {/* Header */}
      {/* Glass Header */}
      <header className="glass-header sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Left side */}
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setShowSidebar(true)}
                className="p-2 text-brown-700 dark:text-white/80 hover:text-brown-900 dark:hover:text-white transition-all duration-200 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg active:scale-95"
              >
                <Icon name="bars" className="h-6 w-6" />
              </button>
              <button
                onClick={() => setActiveTab('home')}
                className="flex items-center space-x-2"
              >
                <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="StudyNest Logo" className="h-8 w-8 object-contain" />
                <span className="text-2xl font-bold text-brown-900 dark:text-white hidden sm:block">StudyNest</span>
              </button>
            </div>

            {/* Right side */}
            <div className="flex items-center space-x-2 sm:space-x-4">
              <button
                onClick={() => setActiveTab('notes')}
                className="p-2 text-brown-700 dark:text-white/80 hover:text-brown-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-all"
                title={t('nav.notes')}
              >
                <Icon name="book-open" className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>

              <NotificationsDropdown onViewAll={() => navigate('/notifications')} />

              <button
                onClick={() => setShowStreakInfo(true)}
                className="flex items-center space-x-1 p-2 text-brown-700 dark:text-white/80 hover:text-brown-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-all"
                title={t('dashboard.studyStreak')}
              >
                <Icon name="lightning" className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-500" />
                <span className="font-semibold text-sm sm:text-base">{user?.streak || 0}</span>
              </button>

              <button
                onClick={() => setActiveTab('profile')}
                className="relative"
                title={t('nav.profile')}
              >
                <div className="w-8 h-8 bg-gradient-brown rounded-full flex items-center justify-center text-white font-semibold text-sm overflow-hidden ring-2 ring-white/20">
                  {user?.avatar ? (
                    <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    (user?.name?.charAt(0) || user?.nickname?.charAt(0) || user?.username?.charAt(0) || 'S')
                  )}
                </div>
                {(user?.preferences?.privacy as Record<string, unknown>)?.showOnlineStatus !== false && isSocketConnected && (
                  <span className="absolute bottom-0 right-0 translate-x-1/4 translate-y-1/4 w-3 h-3 rounded-full bg-green-500 ring-2 ring-[var(--bg-primary,white)] dark:ring-brown-800" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - extra bottom padding for floating nav pill */}
      <div
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 sm:pb-8"
        style={{ paddingBottom: 'calc(var(--sn-bottom-nav-h, 96px) + env(safe-area-inset-bottom))' }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Floating Glass Navigation Pill */}
      <nav ref={navRef} className="glass-nav-pill">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
          >
            <Icon name={item.icon} className="icon" />
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Sidebar */}
      <Sidebar
        isOpen={showSidebar}
        onClose={() => setShowSidebar(false)}
        onNavigate={(page) => {
          setActiveTab(page);
          setShowSidebar(false);
        }}
      />

      {/* Streak Info Modal */}
      {showStreakInfo && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 pb-28">
          <div className="glass-modal-modern p-6 max-w-sm w-full">
            <div className="text-center">
              <Icon name="lightning" className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-brown-900 dark:text-brown-100 mb-2">{t('dashboard.studyStreak')}</h3>
              <p className="text-3xl font-bold text-brown-600 dark:text-brown-400 mb-2">{user?.streak || 0} {t('dashboard.days')}</p>
              <p className="text-brown-600 dark:text-brown-300 text-sm mb-4">
                {t('dashboard.keepStudying')}
              </p>
              <button
                onClick={() => setShowStreakInfo(false)}
                className="bg-gradient-brown text-white px-4 py-2 rounded-lg hover:opacity-90 transition-all"
              >
                {t('common.gotIt')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;