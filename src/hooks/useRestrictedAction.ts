import { useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext.context';
import { useLanguage } from '../contexts/LanguageContext';
import { isEmailVerified, isLimitedUser } from '../utils/verification';

export const useRestrictedAction = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const isVerified = isEmailVerified(user);
  const isLimited = isLimitedUser(user);

  // Silence logs unless debug flag is set in localStorage
  const DEBUG_RESTRICTION = import.meta.env.DEV && (localStorage.getItem('debug_restriction') === '1');
  if (DEBUG_RESTRICTION && user) {
    console.log('[useRestrictedAction] Debug:', {
      userId: user.id,
      authProvider: user.authProvider || user.provider,
      isVerified,
      isLimited,
      email: user.email,
      isOnboarded: user.isOnboarded,
      isEmailVerified: user.isEmailVerified
    });
  }

  const requireVerified = useCallback((actionKey?: string) => {
    if (!isLimited) return true;

    // Standardized message: "Verify first" + optional specific "to [action]"
    const verifyFirst = t('restriction.verifyFirst') || 'Verify your email first';
    const actionText = actionKey 
      ? ` — ${t(`restriction.action.${actionKey}`) || actionKey}`
      : '';
    
    const message = `${verifyFirst}${actionText}`;

    window.dispatchEvent(
      new CustomEvent('studynest:toast', {
        detail: { message, type: 'warning', duration: 4000 },
      })
    );

    return false;
  }, [isLimited, t]);

  const checkRestriction = useCallback((actionKey: string = 'perform this action') => {
    return requireVerified(actionKey);
  }, [requireVerified]);

  return { 
    checkRestriction, 
    requireVerified, 
    isLimited, 
    isVerified, 
    isEmailVerified: isVerified 
  };
};
