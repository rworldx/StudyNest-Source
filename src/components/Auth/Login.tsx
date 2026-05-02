import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import Icon from '../ui/Icon';
import SEO from '../common/SEO';
import { validateEmail, getValidationMessage } from '../../utils/emailValidation';
import GoogleSignInButton from './GoogleSignInButton';
import TwoFactorLogin from './TwoFactorLogin';

const Login: React.FC = () => {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [emailValidation, setEmailValidation] = useState<{ isValid: boolean; message: string } | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, isLoading, getFieldError, clearFieldError, clearError, error: authError } = useAuth();
  const { t } = useLanguage();
  const { isDark } = useTheme();

  // Check for specialized logout redirects
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const reason = searchParams.get('reason');

    if (reason) {
      if (reason === 'session_revoked') {
        setError(t('auth.sessionRevoked') || 'This session has been signed out. Please log in again.');
      } else if (reason === 'session_expired') {
        setError(t('auth.sessionExpired') || 'Your session has expired. Please log in again.');
      } else if (reason === 'refresh_failed') {
        setError(t('auth.refreshFailed') || 'Your login session is no longer active. Please sign in again.');
      }

      // Clean up URL to avoid persistent error across reloads
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [location.search, t]);

  // Handle email/username input with validation
  const handleUsernameOrEmailChange = (value: string) => {
    setUsernameOrEmail(value);

    // Only validate if it looks like an email (contains @)
    if (value.includes('@')) {
      const result = validateEmail(value, { allowNonGmail: true });
      setEmailValidation({
        isValid: result.isValid,
        message: getValidationMessage(result)
      });
    } else {
      setEmailValidation(null);
    }
  };

  // Guard against double-submit (ref is instant, unlike isLoading from context)
  const isSubmittingRef = useRef(false);
  const retryRef = useRef<number | null>(null);
  const didAutoRetryRef = useRef(false);

  // Cleanup timeout on unmount
  useEffect(() => {
    const currentRetry = retryRef.current;
    return () => {
      if (currentRetry) window.clearTimeout(currentRetry);
    };
  }, []);

  const attemptLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmittingRef.current) return; // Block duplicate requests

    isSubmittingRef.current = true;
    setError('');
    setErrorCode('');
    clearError();

    // Reset retry flag if this is a manual user submission
    if (e) {
      didAutoRetryRef.current = false;
      if (retryRef.current) window.clearTimeout(retryRef.current);
    }

    console.log('Login attempt starting...');

    try {
      const response = await login(usernameOrEmail, password);

      if (response && 'requires2FA' in response && response.requires2FA) {
        setRequires2FA(true);
        setTempToken(response.tempToken);
        return;
      }

      console.log('Login successful, navigating...');
      const searchParams = new URLSearchParams(location.search);
      const returnTo = searchParams.get('returnTo');

      // Security: only redirect if it's an internal path
      if (returnTo && returnTo.startsWith('/')) {
        navigate(returnTo, { replace: true });
      } else {
        navigate('/dashboard');
      }
    } catch (err: unknown) {
      // Extract error code for specialized UI handling (e.g. Google-only accounts)
      const code = (err as { response?: { data?: { error?: { code?: string } } } })
        ?.response?.data?.error?.code;
      if (code) setErrorCode(code);
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // If user is already authenticated (or becomes authenticated), redirect
  useEffect(() => {
    if (user) {
      const searchParams = new URLSearchParams(location.search);
      const returnTo = searchParams.get('returnTo');
      if (returnTo && returnTo.startsWith('/')) {
        navigate(returnTo, { replace: true });
      } else {
        navigate('/dashboard');
      }
    }
  }, [user, navigate, location.search]);

  if (requires2FA) {
    return (
      <div className="min-h-screen bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 flex items-center justify-center px-4 py-6" style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
        <TwoFactorLogin
          tempToken={tempToken}
          onVerificationSuccess={() => navigate('/dashboard')}
          onBack={() => {
            setRequires2FA(false);
            setTempToken('');
            setPassword(''); // Clear password on back
          }}
        />
      </div>
    );
  }

  return (
    <div className="auth-page min-h-screen bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 flex items-center justify-center px-4 py-6" style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
      <SEO title="Log In" description="Log in to StudyNest to connect with study partners and access AI-powered study tools." />
      <div className="auth-edu-particles" aria-hidden="true">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15v-3.75m0 0l6-2.25m-6 2.25l6 2.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="3" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 3l18 18M3 21h18L3 3z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M8 6h8M8 10h8M8 14h4" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M5 14.5l-1.456 1.455a1.5 1.5 0 001.06 2.545h14.793a1.5 1.5 0 001.06-2.545L19 14.5" /></svg></span>
            {/* New 8 icons for fuller background */}
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.315 48.315 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M5 14.5l-1.456 1.455a1.5 1.5 0 001.06 2.545h14.793a1.5 1.5 0 001.06-2.545L19 14.5" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" /><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" /></svg></span>
      </div>
      <div className="auth-card-layer max-w-md w-full">
        <div className="landing-glass-card-static auth-card-animated p-8">
          <div className="auth-edu-particles auth-edu-particles--inside" aria-hidden="true">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15v-3.75m0 0l6-2.25m-6 2.25l6 2.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="3" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 3l18 18M3 21h18L3 3z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M8 6h8M8 10h8M8 14h4" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M5 14.5l-1.456 1.455a1.5 1.5 0 001.06 2.545h14.793a1.5 1.5 0 001.06-2.545L19 14.5" /></svg></span>
            {/* New 8 icons for fuller background */}
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.315 48.315 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5m-4.75-11.396c.251.023.501.05.75.082M5 14.5l-1.456 1.455a1.5 1.5 0 001.06 2.545h14.793a1.5 1.5 0 001.06-2.545L19 14.5" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" /></svg></span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z" /><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0013.5 3v7.5z" /></svg></span>
          </div>
          {/* Header */}
          <div className="auth-content">
            <div className="text-center mb-8">
              <div className="flex items-center justify-center space-x-2 mb-4">
                <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="StudyNest Logo" className="h-8 w-8 object-contain" />
                <span className="text-2xl font-bold text-brown-900 dark:text-brown-100">StudyNest</span>
              </div>
              <h2 className="text-3xl font-bold text-brown-900 dark:text-brown-100 mb-2">{t('auth.welcomeBack')}</h2>
              <p className="text-brown-600 dark:text-brown-300">{t('auth.signInToContinue')}</p>
            </div>

            {/* Form */}
            <form onSubmit={attemptLogin} className="space-y-6">
              {(authError || error) && (
                <div className={`px-4 py-3 rounded-lg border ${errorCode === 'GOOGLE_ACCOUNT'
                  ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                  : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'
                }`}>
                  {errorCode === 'GOOGLE_ACCOUNT' ? (
                    <div className="space-y-2">
                      <p>{t('auth.googleAccountOnly') || 'This account was created using Google. Please sign in with Google or use "Forgot Password" to set a password.'}</p>
                      <div className="flex items-center gap-3 text-sm font-medium">
                        <Link to="/forgot-password" className="underline hover:no-underline">
                          {t('auth.forgotPassword')}
                        </Link>
                      </div>
                    </div>
                  ) : (
                    authError || error
                  )}
                </div>
              )}

              <div>
                <label htmlFor="usernameOrEmail" className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                  {t('auth.usernameOrEmail')}
                </label>
                <div className="relative glass-form">
                  <Icon
                    name="user"
                    className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
                    style={{ color: isDark ? '#a18072' : '#374151' }}
                    color={isDark ? '#a18072' : '#374151'}
                    stroke={isDark ? '#a18072' : '#374151'}
                    strokeWidth={2}
                  />
                  <input
                    id="usernameOrEmail"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={usernameOrEmail}
                    onChange={(e) => {
                      handleUsernameOrEmailChange(e.target.value);
                      clearFieldError('usernameOrEmail');
                      clearFieldError('email');
                      clearFieldError('username');
                      setError('');
                      setErrorCode('');
                    }}
                    className={`relative z-0 w-full pl-10 pr-4 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent ${emailValidation && !emailValidation.isValid ? 'border-red-300 focus:border-red-500 focus:ring-red-500' :
                      emailValidation && emailValidation.isValid ? 'border-green-300 focus:border-green-500 focus:ring-green-500' : ''
                      }`}
                    placeholder={t('auth.enterEmailOrUsername') || 'Enter email or username'}
                    required
                  />
                </div>
                {(getFieldError('usernameOrEmail') || getFieldError('email') || getFieldError('username')) && (
                  <p className="text-red-600 dark:text-red-400 text-sm mt-1">
                    {getFieldError('usernameOrEmail') || getFieldError('email') || getFieldError('username')}
                  </p>
                )}

                {/* Email validation feedback */}
                {emailValidation && (
                  <div className={`mt-2 text-sm ${emailValidation.isValid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                    }`}>
                    <div className="flex items-center">
                      <Icon
                        name={emailValidation.isValid ? 'check' : 'x'}
                        className={`h-4 w-4 mr-2 ${emailValidation.isValid ? 'text-green-500' : 'text-red-500'
                          }`}
                      />
                      {emailValidation.message}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
                  {t('auth.password')}
                </label>
                <div className="relative glass-form">
                  <Icon
                    name="lock"
                    className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
                    style={{ color: isDark ? '#a18072' : '#374151' }}
                    color={isDark ? '#a18072' : '#374151'}
                    stroke={isDark ? '#a18072' : '#374151'}
                    strokeWidth={2}
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                      setError('');
                      setErrorCode('');
                    }}
                    className="relative z-0 w-full pl-10 pr-12 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                    placeholder={t('auth.password')}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="auth-field-icon absolute right-3 top-1/2 transform -translate-y-1/2 z-10 hover:text-gray-800 dark:hover:text-gray-800"
                    style={{ color: isDark ? '#a18072' : '#374151' }}
                  >
                    <Icon name={showPassword ? 'eye-off' : 'eye'} className="h-5 w-5" />
                  </button>
                </div>
                {getFieldError('password') && (
                  <p className="text-red-600 dark:text-red-400 text-sm mt-1">
                    {getFieldError('password')}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading || !usernameOrEmail.trim() || !password.trim()}
                className="w-full landing-glass-btn bg-gradient-brown text-white py-3 rounded-2xl font-semibold hover:opacity-90 duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (t('auth.signingIn') || 'Signing In...') : t('auth.login')}
              </button>

              {/* iOS Glass Divider */}
              <div className="relative flex items-center justify-center py-2">
                <div className="flex-1 h-px" style={{
                  background: isDark
                    ? 'linear-gradient(to right, transparent, rgba(255, 255, 255, 0.15) 50%, transparent)'
                    : 'linear-gradient(to right, transparent, rgba(139, 92, 72, 0.2) 50%, transparent)',
                }}></div>
                <span className="px-4 text-sm font-medium" style={{
                  background: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.6)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  color: isDark ? 'rgba(161, 128, 114, 0.9)' : 'rgba(87, 57, 45, 0.8)',
                  borderRadius: '12px',
                  padding: '6px 16px',
                  border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(255, 255, 255, 0.4)',
                }}>
                  {t('auth.orContinueWith') || 'Or continue with'}
                </span>
                <div className="flex-1 h-px" style={{
                  background: isDark
                    ? 'linear-gradient(to left, transparent, rgba(255, 255, 255, 0.15) 50%, transparent)'
                    : 'linear-gradient(to left, transparent, rgba(139, 92, 72, 0.2) 50%, transparent)',
                }}></div>
              </div>

              {/* Google Sign In */}
              <GoogleSignInButton
                mode="login"
                onSuccess={() => {
                  console.log('Google login successful');
                }}
                onError={(error) => {
                  setError(error);
                }}
              />

              {/* Forgot Password Button */}
              <div className="text-center">
                <Link
                  to="/forgot-password"
                  className="text-brown-600 dark:text-brown-400 hover:text-brown-700 dark:hover:text-brown-300 font-medium text-sm"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
            </form>

            {/* Footer */}
            <div className="mt-8 text-center">
              <p className="text-brown-600 dark:text-brown-300">
                {t('auth.dontHaveAccount')}{' '}
                <Link to="/signup" className="text-brown-600 dark:text-brown-400 hover:text-brown-700 dark:hover:text-brown-300 font-semibold">
                  {t('auth.signup')}
                </Link>
              </p>
              <Link to="/" className="text-sm text-brown-500 dark:text-brown-400 hover:text-brown-700 dark:hover:text-brown-300 mt-4 inline-block">
                {t('auth.backToHome')}
              </Link>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Login;