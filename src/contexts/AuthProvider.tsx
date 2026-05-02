import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User } from '../types';
import { apiService, RegisterData, GoogleAuthData, AuthResponse, OnboardingInitResponse } from '../services/api';
import { socketService } from '../services/socketService';
import { AuthContext } from './AuthContext.context';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string | null }>({});

  useEffect(() => {
    const handleForcedLogout = (event: Event) => {
      const customEvent = event as CustomEvent<{ reason?: string }>;
      const reason = customEvent.detail?.reason || 'session_expired';

      console.warn(`⚠️ Forced logout event received (reason: ${reason}). Cleaning up local session.`);

      localStorage.removeItem('studynest_token');
      localStorage.removeItem('studynest_user');
      localStorage.removeItem('studynest_refresh_token');
      localStorage.removeItem('studynest_onboarding_token');

      setUser(null);
      setToken(null);
      socketService.disconnect();

      window.dispatchEvent(new CustomEvent('performance:clear-cache'));

      import('../lib/queryClient').then(({ queryClient }) => {
        queryClient.clear();
      }).catch(() => { /* ignore */ });

      if (window.location.pathname !== '/login') {
        window.location.href = `/login?reason=${reason}`;
      }
    };

    window.addEventListener('auth:forced-logout', handleForcedLogout);
    return () => window.removeEventListener('auth:forced-logout', handleForcedLogout);
  }, []);

  useEffect(() => {
    const initializeAuth = async () => {
      const savedUser = localStorage.getItem('studynest_user');
      const savedToken = localStorage.getItem('studynest_token');

      if (savedUser && savedToken) {
        try {
          const cachedUser = JSON.parse(savedUser);
          setUser(cachedUser);
          setToken(savedToken);
          setIsLoading(false);

          try {
            const currentUser = await apiService.getCurrentUser();
            setUser(currentUser);
            localStorage.setItem('studynest_user', JSON.stringify(currentUser));
          } catch {
            localStorage.removeItem('studynest_user');
            localStorage.removeItem('studynest_token');
            localStorage.removeItem('studynest_refresh_token');
            setUser(null);
            setToken(null);
          }
          return;
        } catch {
          localStorage.removeItem('studynest_user');
        }
      }
      setIsLoading(false);
    };

    initializeAuth();
  }, []);

  const clearError = () => setError(null);
  const clearFieldError = (field: string) => setFieldErrors(prev => ({ ...prev, [field]: null }));
  const getFieldError = (field: string): string | null => fieldErrors[field] || null;

  const handleApiError = (apiError: unknown): string => {
    setFieldErrors({});
    const err = apiError as { 
      fieldErrors?: { field?: string; message?: string };
      response?: { data?: { error?: { field?: string; message?: string; details?: { path?: string; msg?: string }[] } } };
      friendly?: { message?: string };
    };

    if (err.fieldErrors?.field && err.fieldErrors?.message) {
      setFieldErrors({ [err.fieldErrors.field]: err.fieldErrors.message });
      return '';
    }

    if (err.response?.data?.error?.field && err.response.data.error.message) {
      const field = err.response.data.error.field;
      const message = err.response.data.error.message;
      let frontendField = field;
      if (field === 'email' || field === 'username') frontendField = 'usernameOrEmail';
      setFieldErrors({ [frontendField]: message });
      return '';
    }

    if (err.response?.data?.error?.details && Array.isArray(err.response.data.error.details)) {
      const newFieldErrors: { [key: string]: string } = {};
      err.response.data.error.details.forEach((detail) => {
        if (detail.path) newFieldErrors[detail.path] = detail.msg || 'Invalid field';
      });
      setFieldErrors(newFieldErrors);
      return '';
    }

    if (err.friendly?.message) return err.friendly.message;
    return "We couldn't complete your request right now. Please try again.";
  };

  const login = async (usernameOrEmail: string, password: string) => {
    setIsLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const response = await apiService.login({ usernameOrEmail, password });
      if ('requires2FA' in response && response.requires2FA) {
        return { requires2FA: true, tempToken: response.tempToken };
      }
      const authResponse = response as AuthResponse;
      setUser(authResponse.user);
      setToken(authResponse.token);
      localStorage.setItem('studynest_user', JSON.stringify(authResponse.user));
      try { await refreshUser(true); } catch { /* ignore */ }
      // Request browser notification permission after login (non-blocking)
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const verify2FALogin = async (tempToken: string, code: string, trustDevice: boolean) => {
    setIsLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const response = await apiService.verify2FALogin(tempToken, code, trustDevice);
      setUser(response.user);
      setToken(response.token);
      localStorage.setItem('studynest_user', JSON.stringify(response.user));
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (userData: RegisterData): Promise<OnboardingInitResponse> => {
    setIsLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      return await apiService.register(userData);
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (googleAuthData: GoogleAuthData): Promise<void | OnboardingInitResponse> => {
    setIsLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const response = await apiService.loginWithGoogle(googleAuthData);
      if ('needsOnboarding' in response && response.needsOnboarding) return response as OnboardingInitResponse;
      const authResp = response as AuthResponse;
      setUser(authResp.user);
      setToken(authResp.token);
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signupWithGoogle = async (googleAuthData: GoogleAuthData & { username?: string }): Promise<void | OnboardingInitResponse> => {
    setIsLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const response = await apiService.registerWithGoogle(googleAuthData);
      if ('needsOnboarding' in response && response.needsOnboarding) return response as OnboardingInitResponse;
      const authResp = response as AuthResponse;
      setUser(authResp.user);
      setToken(authResp.token);
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const linkGoogleAccount = async (credential: string) => {
    if (!user) throw new Error('Logged in user required');
    setError(null);
    try {
      const updatedUser = await apiService.linkGoogleAccount(credential);
      setUser(updatedUser);
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    }
  };

  const unlinkGoogleAccount = async () => {
    if (!user) throw new Error('Logged in user required');
    setError(null);
    try {
      const updatedUser = await apiService.unlinkGoogleAccount();
      setUser(updatedUser);
    } catch (error: unknown) {
      const generalError = handleApiError(error);
      if (generalError) setError(generalError);
      throw error;
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try { await apiService.logout(); } catch { /* ignore */ } finally {
      socketService.disconnect();
      window.dispatchEvent(new CustomEvent('performance:clear-cache'));
      localStorage.removeItem('studynest_token');
      localStorage.removeItem('studynest_user');
      localStorage.removeItem('studynest_refresh_token');
      localStorage.removeItem('studynest_onboarding_token');
      setUser(null);
      setToken(null);
      
      import('../lib/queryClient').then(({ queryClient }) => {
        queryClient.clear();
      }).catch(() => { /* ignore */ });

      setIsLoading(false);
    }
  };

  const updateProfile = async (updates: Partial<User>): Promise<User | undefined> => {
    if (!user) return;
    setError(null);
    try {
      const updatedBackendUser = await apiService.updateProfile(updates);
      const normalizedUser: User = {
        ...updatedBackendUser,
        id: updatedBackendUser.id || updatedBackendUser._id || user.id,
      } as unknown as User; 
      setUser(normalizedUser);
      try { localStorage.setItem('studynest_user', JSON.stringify(normalizedUser)); } catch { /* ignore */ }
      return normalizedUser;
    } catch (error: unknown) {
      const errObj = error as { friendly?: { message?: string } };
      setError(errObj.friendly?.message || "Couldn't save changes.");
      throw error;
    }
  };

  const updateUser = useCallback((next: Partial<User> | User) => {
    setUser(prev => {
      const p = (prev || {}) as Record<string, unknown>;
      const n = (next || {}) as Record<string, unknown>;
      const merged = { ...p, ...n } as unknown as User;
      if (n.preferences && p.preferences) {
        const pPrefs = p.preferences as User['preferences'];
        const nPrefs = n.preferences as Partial<User['preferences']>;
        merged.preferences = { ...pPrefs, ...nPrefs } as User['preferences'];
        if (nPrefs?.privacy && pPrefs?.privacy) merged.preferences!.privacy = { ...pPrefs.privacy, ...nPrefs.privacy };
        if (nPrefs?.notifications && pPrefs?.notifications) merged.preferences!.notifications = { ...pPrefs.notifications, ...nPrefs.notifications };
      }
      try { localStorage.setItem('studynest_user', JSON.stringify(merged)); } catch { /* ignore */ }
      return merged as User;
    });
  }, []);

  const lastRefreshRef = useRef<number>(0);
  const refreshUser = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastRefreshRef.current < 60_000) return;
    lastRefreshRef.current = now;
    try {
      const currentUser = await apiService.getCurrentUser();
      setUser(currentUser);
      localStorage.setItem('studynest_user', JSON.stringify(currentUser));
    } catch { /* ignore */ }
  }, []);

  const value = {
    user, token, login, verify2FALogin, signup, loginWithGoogle, signupWithGoogle,
    linkGoogleAccount, unlinkGoogleAccount, logout, updateProfile, updateUser,
    setToken, refreshUser, isLoading, error, fieldErrors, clearError,
    clearFieldError, getFieldError
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
