import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext.context';
import Icon from './ui/Icon';
import { useTheme } from '../contexts/ThemeContext.context';
import SEO from './common/SEO';

const Landing: React.FC = () => {
  const navigate = useNavigate();
  const { t, language, setLanguage } = useLanguage();
  const { user } = useAuth();
  const { theme, setTheme, currentTheme, isDark } = useTheme();

  // Mobile menu state
  const [menuOpen, setMenuOpen] = useState(false);

  // If authenticated and we are on '/', go to last path if present; else dashboard
  useEffect(() => {
    if (user) {
      try {
        const last = sessionStorage.getItem('nav.currPath');
        if (window.location.pathname === '/') {
          if (last && last !== '/' && last !== '/login' && last !== '/signup') {
            navigate(last, { replace: true });
            return;
          }
          navigate('/dashboard', { replace: true });
        }
      } catch {
        if (window.location.pathname === '/') navigate('/dashboard', { replace: true });
      }
    }
  }, [user, navigate]);

  // Lock body scroll + close on Escape while mobile menu is open
  useEffect(() => {
    if (!menuOpen) return;

    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  // Close menu on route change (login/signup navigation)
  const navigateTo = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  const features = [
    {
      icon: "users",
      title: t('landing.smartMatching'),
      description: t('landing.smartMatchingDesc')
    },
    {
      icon: "video",
      title: t('landing.easyScheduling'),
      description: t('landing.easySchedulingDesc')
    },
    {
      icon: "calendar",
      title: t('landing.builtInChat'),
      description: t('landing.builtInChatDesc')
    },
    {
      icon: "message",
      title: t('landing.studyTools'),
      description: t('landing.studyToolsDesc')
    },
    {
      icon: "brain",
      title: t('landing.aiAssistant'),
      description: t('landing.aiAssistantDesc')
    },
    {
      icon: "chart",
      title: t('landing.progressTracking'),
      description: t('landing.progressTrackingDesc')
    }
  ];

  const themeOptions: { value: string; label: string }[] = useMemo(() => ([
    { value: 'app-light', label: t('settings.theme.appLight') },
    { value: 'app-dark', label: t('settings.theme.appDark') },
    { value: 'standard-light', label: t('settings.theme.standardLight') },
    { value: 'standard-dark', label: t('settings.theme.standardDark') },
    { value: 'rose-light', label: t('settings.theme.roseLight') },
    { value: 'auto', label: t('settings.theme.auto') },
  ]), [t]);

  return (
    <div className="min-h-screen overflow-x-hidden">
      <SEO
        title="AI Study Partner Matching Platform for Students"
        description="Find compatible study partners, join study sessions, collaborate in study rooms, and get AI-powered study help with StudyNest."
        canonical="https://studynest.dev/"
      />
      {/* ── Header ── */}
      <header
        className="fixed top-0 left-0 right-0 z-50"
        style={{
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(25px) saturate(140%)',
          WebkitBackdropFilter: 'blur(25px) saturate(140%)',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.08)',
        }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className={`flex justify-between items-center h-14 sm:h-16 `}>

            {/* Logo */}
            <div className="flex items-center space-x-2 shrink-0">
              <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="StudyNest Logo" className="h-6 w-6 sm:h-8 sm:w-8 object-contain" />
              <span className="text-lg sm:text-2xl font-bold text-brown-900 dark:text-brown-100">StudyNest</span>
            </div>

            {/* ── Desktop nav (lg+) — UNCHANGED ── */}
            <div className={`hidden lg:flex items-center space-x-1.5 sm:space-x-3`}>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'ar')}
                className="landing-glass-btn-outline appearance-none px-2 py-1.5 sm:pl-3 sm:pr-8 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm text-brown-900 dark:text-brown-100 w-[52px] sm:w-auto"
              >
                <option value="en">EN</option>
                <option value="ar">AR</option>
              </select>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as import('../contexts/ThemeContext').Theme)}
                className="landing-glass-btn-outline appearance-none px-2 py-1.5 sm:pl-3 sm:pr-8 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm text-brown-900 dark:text-brown-100 w-[52px] sm:w-auto"
                title={currentTheme}
              >
                {themeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {/* Nav links removed as per request */}
              <button
                onClick={() => navigate('/login')}
                className="landing-glass-btn-outline px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm text-brown-700 dark:text-brown-300 hover:text-brown-600 dark:hover:text-brown-200 whitespace-nowrap"
              >
                {t('auth.login')}
              </button>
              <button
                onClick={() => navigate('/signup')}
                className="landing-glass-btn bg-gradient-brown text-white px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm hover:opacity-90 transition-all whitespace-nowrap"
              >
                {t('auth.signup')}
              </button>
            </div>

            {/* ── Mobile nav (< lg) — hamburger + Sign Up ── */}
            <div className={`flex lg:hidden items-center gap-2 `}>
              {/* Primary CTA always visible */}
              <button
                onClick={() => navigateTo('/signup')}
                className="landing-glass-btn bg-gradient-brown text-white px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap"
                style={{ minHeight: 44, minWidth: 44 }}
              >
                {t('auth.signup')}
              </button>

              {/* Hamburger toggle */}
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-menu"
                className="landing-glass-btn-outline flex items-center justify-center rounded-lg text-brown-900 dark:text-brown-100"
                style={{ width: 44, height: 44 }}
              >
                {menuOpen ? (
                  /* X icon */
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : (
                  /* Hamburger icon */
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>

      </header>

      {/* ── Mobile menu — top-sheet dropdown ── */}
      {menuOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 bg-black/30 backdrop-blur-sm z-[55]"
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); }}
            aria-hidden="true"
          />
          <div
            id="mobile-nav-menu"
            role="menu"
            className="lg:hidden fixed top-14 sm:top-16 inset-x-0 z-[56]"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-3 mt-1.5 rounded-2xl overflow-hidden max-h-[70vh] overflow-y-auto"
              style={{
                background: 'var(--bg-secondary)',
                backdropFilter: 'blur(24px) saturate(150%)',
                WebkitBackdropFilter: 'blur(24px) saturate(150%)',
                border: '1px solid var(--glass-border, rgba(255,255,255,0.14))',
                boxShadow: '0 8px 40px rgba(0,0,0,0.18)',
                animation: 'mobileMenuDown 0.2s ease-out',
              }}
            >
              <div
                className={`px-4 py-4 flex flex-col gap-3.5 items-start text-left`}
              >
                <div className="w-full">
                  <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-tertiary, #6B5B4E)' }}>
                    {language === 'ar' ? 'اللغة' : 'Language'}
                  </p>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'en' | 'ar')}
                    className="landing-glass-btn-outline appearance-none w-full px-3 rounded-xl text-sm"
                    style={{ minHeight: 44, color: 'var(--text-primary, #1a1207)' }}
                  >
                    <option value="en">English</option>
                    <option value="ar">العربية</option>
                  </select>
                </div>

                <div className="w-full">
                  <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-tertiary, #6B5B4E)' }}>
                    {language === 'ar' ? 'المظهر' : 'Theme'}
                  </p>
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value as import('../contexts/ThemeContext').Theme)}
                    className="landing-glass-btn-outline appearance-none w-full px-3 rounded-xl text-sm"
                    style={{ minHeight: 44, color: 'var(--text-primary, #1a1207)' }}
                  >
                    {themeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div className="w-full h-px" style={{ background: 'var(--border, var(--glass-border, rgba(0,0,0,0.1)))' }} />

                <button
                  role="menuitem"
                  onClick={() => navigateTo('/login')}
                  className="landing-glass-btn-outline w-full px-4 rounded-xl text-sm font-medium text-center"
                  style={{ minHeight: 44, color: 'var(--text-secondary, #4A3728)' }}
                >
                  {t('auth.login')}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Spacer for fixed header */}
      <div className="h-14 sm:h-16" />

      {/* ── Hero Section ── */}
      {/* Mobile: reduced vertical padding, tighter text. Desktop: unchanged (lg:py-20) */}
      <section className="py-12 md:py-16 lg:py-20 px-4 sm:px-6 lg:px-8 landing-fade-in">
        <div className="max-w-4xl mx-auto text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-gradient-brown text-white mb-4 shadow-md">
            Public Beta • Early Access
          </span>
          {/* Mobile: text-4xl → md: text-5xl → lg: text-6xl (desktop unchanged) */}
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-brown-900 dark:text-brown-100 mb-4">
            {t('landing.findPerfectStudyPartner')}
            <span className="text-transparent bg-clip-text bg-gradient-brown">

            </span>
          </h1>
          <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-brown-100/80 dark:bg-brown-700/50 border border-brown-200/60 dark:border-brown-600/40 mb-8">
            <span className="text-sm font-semibold text-brown-600 dark:text-brown-300 tracking-wide">
              {t('landing.tagline')}
            </span>
          </div>
          {/* Mobile: constrained width + relaxed line-height. Desktop: max-w-2xl unchanged */}
          <p className="text-xl text-brown-600 dark:text-brown-300 mb-8 leading-relaxed max-w-[28rem] lg:max-w-2xl mx-auto">
            {t('landing.connectWithStudents')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => navigate('/signup')}
              className="landing-glass-btn bg-gradient-brown text-white px-8 py-4 rounded-2xl text-lg font-semibold hover:opacity-90 transition-all duration-300 transform hover:scale-105"
            >
              {t('landing.getStartedFree')}
            </button>
            <button
              onClick={() => navigate('/login')}
              className="landing-glass-btn-outline px-8 py-4 rounded-2xl text-lg font-semibold text-brown-600 dark:text-brown-400 hover:bg-brown-600/10 dark:hover:bg-brown-400/10 transition-all duration-300"
            >
              {t('landing.login')}
            </button>
          </div>
        </div>
      </section>

      {/* ── Features Section ── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white/50 dark:bg-brown-800/50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-brown-900 dark:text-brown-100 mb-4">
              {t('landing.everythingYouNeed')}
            </h2>
            <p className="text-xl text-brown-600 dark:text-brown-300">
              {t('landing.powerfulFeatures')}
            </p>
          </div>

          {/* Featured 7th feature — full width highlight card */}
          <div className="mb-8 landing-card-enter landing-glass-card p-8 border-2 border-brown-200/60 dark:border-brown-600/40 bg-gradient-to-r from-brown-50/80 to-white/80 dark:from-brown-800/60 dark:to-brown-900/60">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div className="flex-shrink-0 flex items-center justify-center w-16 h-16 bg-gradient-brown rounded-2xl shadow-xl">
                <Icon name="sparkles" className="h-8 w-8 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold uppercase tracking-widest text-brown-500 dark:text-brown-400">{t('landing.featuredLabel')}</span>
                </div>
                <h3 className="text-2xl font-bold text-brown-900 dark:text-brown-100 mb-2">
                  {t('landing.communityNotes')}
                </h3>
                <p className="text-brown-600 dark:text-brown-300 text-lg">
                  {t('landing.communityNotesDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="landing-card-enter landing-glass-card p-6"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="flex items-center justify-center w-12 h-12 bg-gradient-brown rounded-xl mb-4 shadow-lg">
                  <Icon name={feature.icon as import('./ui/Icon').IconName} className="h-6 w-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-brown-900 dark:text-brown-100 mb-2">
                  {feature.title}
                </h3>
                <p className="text-brown-600 dark:text-brown-300">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Section ── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-brown landing-cta-section">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-bold text-white mb-4">
            {t('landing.readyToTransform')}
          </h2>
          <p className="text-xl text-brown-100 mb-8">
            {t('landing.joinThousands')}
          </p>
          <button
            onClick={() => navigate('/signup')}
            className="landing-glass-btn bg-white text-brown-600 px-8 py-4 rounded-2xl text-lg font-semibold hover:bg-brown-50 transition-all duration-300 transform hover:scale-105"
          >
            {t('landing.startJourneyToday')}
          </button>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-brown-900 dark:bg-brown-950 text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-12 mb-16">
            <div className="col-span-2 lg:col-span-2">
              <div className="flex items-center space-x-2 mb-6">
                <img src="/logo-dark.png" alt="StudyNest Logo" className="h-8 w-8 object-contain brightness-110" />
                <span className="text-2xl font-bold">{t('landing.brandName')}</span>
              </div>
              <p className="text-brown-300 max-w-sm mb-6">
                The AI-powered collaborative study platform designed to connect students with the right partners, tools, and resources.
              </p>
            </div>

            <div>
              <h4 className="font-bold text-lg mb-6">Platform</h4>
              <ul className="space-y-4 text-brown-400">
                <li><Link to="/features" className="hover:text-white">Features</Link></li>
                <li><Link to="/how-it-works" className="hover:text-white">How it Works</Link></li>
                <li><Link to="/university-students" className="hover:text-white">For Students</Link></li>
                <li><Link to="/resources" className="hover:text-white">Resources</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-lg mb-6">Explore</h4>
              <ul className="space-y-4 text-brown-400">
                <li><Link to="/study-partner-matching" className="hover:text-white">Partner Matching</Link></li>
                <li><Link to="/online-study-rooms" className="hover:text-white">Study Rooms</Link></li>
                <li><Link to="/ai-study-assistant" className="hover:text-white">AI Assistant</Link></li>
                <li><Link to="/group-study-sessions" className="hover:text-white">Group Sessions</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-lg mb-6">Legal</h4>
              <ul className="space-y-4 text-brown-400">
                <li><Link to="/privacy" className="hover:text-white">Privacy</Link></li>
                <li><Link to="/terms" className="hover:text-white">Terms</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-10 border-t border-white/5 text-center text-brown-400">
            <p className="text-sm">{t('landing.footerCopyright')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
