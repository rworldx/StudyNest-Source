import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';

import { useTheme } from '../../contexts/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { ensureGisInitialized, renderGisButton, decodeGoogleJWT, validateGoogleUserInfo, mapGoogleUserToRegisterData } from '../../utils/googleAuth';

interface GoogleSignInButtonProps {
  mode: 'login' | 'signup';
  className?: string;
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  mode,
  className = '',
  onSuccess,
  onError
}) => {
  const { loginWithGoogle, signupWithGoogle } = useAuth();

  const { isDark } = useTheme();
  const navigate = useNavigate();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  
  useEffect(() => {
    let cancelled = false;

    const initializeGoogleButton = async () => {
      const el = buttonRef.current;
      if (!el) return;

      try {
        const handleGoogleResponse = async (response: { credential: string }) => {
          if (cancelled) return;
          setIsGoogleLoading(true);
          try {
            const userInfo = decodeGoogleJWT(response.credential);

            if (!validateGoogleUserInfo(userInfo)) {
              throw new Error('Invalid Google user information');
            }

            const mappedData = mapGoogleUserToRegisterData(userInfo);
            const googleAuthData = {
              credential: response.credential,
              email: mappedData.email,
              name: mappedData.nickname,
              avatar: mappedData.avatar,
              googleId: mappedData.googleId,
            };

            const result = mode === 'login'
              ? await loginWithGoogle(googleAuthData)
              : await signupWithGoogle({ ...googleAuthData, username: mappedData.username });

            const { resolvePostGoogleAuthRoute } = await import('../../utils/googleAuth');
            // Assuming we can get user from somewhere if needed, but 'result' usually has what we need
            // In the button, 'user' from context might be stale or not yet updated before navigate
            const targetRoute = resolvePostGoogleAuthRoute(result, null);

            if (targetRoute === '/onboarding') {
              const googleProfile = result && typeof result === 'object' && 'googleProfile' in result ? result.googleProfile : undefined;
              navigate('/onboarding', { state: { googleProfile } });
            } else {
              onSuccess?.();
              navigate('/dashboard');
            }
          } catch (error: unknown) {
            const err = error as { friendly?: { message?: string }; message?: string };
            console.error('Google Sign-In failed:', err);
            onError?.(err.friendly?.message || err.message || 'Google Sign-In failed');
          } finally {
            if (!cancelled) setIsGoogleLoading(false);
          }
        };

        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
        
        await ensureGisInitialized({
          clientId,
          callback: handleGoogleResponse
        });

        if (!cancelled && el) {
          renderGisButton(el, {
            theme: isDark ? 'filled_black' : 'outline',
            text: mode === 'signup' ? 'signup_with' : 'signin_with',
            width: el.offsetWidth ? String(el.offsetWidth) : '320'
          });
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to initialize Google button:', error);
        }
      }
    };

    initializeGoogleButton();

    return () => {
      cancelled = true;
    };
  }, [mode, loginWithGoogle, signupWithGoogle, navigate, onSuccess, onError, isDark]);

  return (
    <div className={`w-full ${className}`}>
      <div className="relative w-full">
        {isGoogleLoading && (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl z-10" style={{
            background: isDark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(255, 255, 255, 0.8)',
            backdropFilter: 'blur(8px)',
          }}>
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brown-600"></div>
          </div>
        )}

        <div 
          className="w-full flex justify-center"
          style={{ 
            backgroundColor: 'transparent', 
            borderRadius: '20px', 
            overflow: 'hidden', 
            height: '40px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <div
            ref={buttonRef}
            className="w-full"
            style={{ 
              minHeight: '40px',
              display: 'flex',
              justifyContent: 'center',
              colorScheme: 'light'
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default GoogleSignInButton;
