import { useState, useCallback, useEffect } from 'react';
import { apiService } from '../../../../services/api';

export function useUsernameCheck(
  username: string,
  hasOnboardingToken: boolean,
  t: (key: string) => string
) {
  const [usernameStatus, setUsernameStatus] = useState<'checking' | 'available' | 'taken' | ''>('');
  const [usernameError, setUsernameError] = useState('');

  const checkUsernameAvailability = useCallback(async (name: string) => {
    if (!name) {
      setUsernameStatus('');
      setUsernameError('');
      return;
    }
    if (name.length < 3) {
      setUsernameStatus('');
      return;
    }
    if (!/^[a-zA-Z0-9_.]+$/.test(name)) {
      setUsernameStatus('');
      setUsernameError(t('auth.usernameInvalid') || 'Username can only contain lowercase letters, numbers, underscores, and periods');
      return;
    }
    setUsernameStatus('checking');
    try {
      const checkFn = hasOnboardingToken ? apiService.onboardingCheckUsername.bind(apiService) : apiService.checkUsername.bind(apiService);
      const response = await checkFn(name);
      if (response.available) {
        setUsernameStatus('available');
        setUsernameError('');
      } else {
        setUsernameStatus('taken');
        setUsernameError(t('auth.usernameTaken') || 'Username is already taken');
      }
    } catch (error: unknown) {
      setUsernameStatus('');
      const serverMessage = (error as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setUsernameError(serverMessage || t('common.networkError') || 'Unable to verify username availability');
    }
  }, [t, hasOnboardingToken]);

  // Debounce username check (300ms)
  useEffect(() => {
    if (username) {
      const timeoutId = setTimeout(() => {
        checkUsernameAvailability(username);
      }, 300);
      return () => clearTimeout(timeoutId);
    } else {
      setUsernameStatus('');
      setUsernameError('');
    }
  }, [username, checkUsernameAvailability]);

  const handleUsernameChange = useCallback((value: string): string => {
    const cleanValue = value.toLowerCase().trim().replace(/[^a-z0-9_.]/g, '');
    if (cleanValue.length > 0 && cleanValue.length < 3) {
      setUsernameError(t('auth.usernameTooShort') || 'Username must be at least 3 characters long');
    } else {
      setUsernameError('');
    }
    return cleanValue;
  }, [t]);

  return {
    usernameStatus,
    setUsernameStatus,
    usernameError,
    handleUsernameChange,
  };
}
