// Handles Google Sign-In integration with Google Identity Services
import type { OnboardingInitResponse } from '../services/api/types/auth';
import type { User } from '../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: GoogleIdConfig) => void;
          renderButton: (parent: HTMLElement, options: GoogleButtonConfig) => void;
          prompt: (callback?: (notification: PromptMomentNotification) => void) => void;
          revoke: (email: string, callback: (done: RevocationResponse) => void) => void;
          disableAutoSelect: () => void;
        };
      };
    };
    __gisInitPromise?: Promise<void>;
    __gisInitialized?: boolean;
    __studynest_gsi_config?: string;
  }
}

interface GoogleIdConfig {
  client_id: string;
  callback: (response: CredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
  use_fedcm_for_prompt?: boolean;
}

interface GoogleButtonConfig {
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  width?: string;
}

interface CredentialResponse {
  credential: string;
  select_by?: string;
}

interface PromptMomentNotification {
  isNotDisplayed(): boolean;
  isSkippedMoment(): boolean;
  isDismissedMoment(): boolean;
  getNotDisplayedReason(): string;
  getSkippedReason(): string;
  getDismissedReason(): string;
}

interface RevocationResponse {
  successful: boolean;
  error?: string;
}

export interface GoogleUserInfo {
  sub: string; // Google ID
  email: string;
  email_verified: boolean;
  name: string;
  given_name: string;
  family_name: string;
  picture: string;
  locale?: string;
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export function decodeGoogleJWT(credential: string): GoogleUserInfo {
  try {
    const parts = credential.split('.');
    if (parts.length !== 3) throw new Error('Invalid JWT');
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded) as GoogleUserInfo;
  } catch (error) {
    console.error('JWT Decode Error:', error);
    throw new Error('Invalid Google credential');
  }
}

export function validateGoogleUserInfo(userInfo: GoogleUserInfo): boolean {
  return !!(userInfo.sub && userInfo.email && userInfo.email_verified);
}

export function mapGoogleUserToRegisterData(googleUser: GoogleUserInfo) {
  const emailUsername = googleUser.email.split('@')[0].toLowerCase();
  const cleanUsername = emailUsername.replace(/[^a-z0-9_.]/g, '');
  return {
    email: googleUser.email,
    username: cleanUsername,
    nickname: googleUser.given_name || googleUser.name || cleanUsername,
    avatar: googleUser.picture,
    googleId: googleUser.sub
  };
}

export type GisInitOptions = {
  clientId?: string;
  callback: (response: CredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
};

/**
 * Ensures GIS is initialized exactly once globally.
 */
export function ensureGisInitialized(opts: GisInitOptions): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.__gisInitialized) return Promise.resolve();

  if (!window.__gisInitPromise) {
    window.__gisInitPromise = new Promise<void>((resolve, reject) => {
      const checkAndInit = () => {
        if (!window.google?.accounts?.id) {
          setTimeout(checkAndInit, 100);
          return;
        }

        try {
          window.google.accounts.id.initialize({
            client_id: opts.clientId || GOOGLE_CLIENT_ID,
            callback: opts.callback,
            auto_select: opts.auto_select ?? false,
            cancel_on_tap_outside: opts.cancel_on_tap_outside ?? true,
            use_fedcm_for_prompt: true,
          });
          window.__gisInitialized = true;
          resolve();
        } catch (e) {
          reject(e);
        }
      };
      
      checkAndInit();
      // Safety timeout
      setTimeout(() => reject(new Error('GIS Load Timeout')), 10000);
    });
  }

  return window.__gisInitPromise;
}

/**
 * Renders the GIS button with a per-container guard to prevent duplicate buttons.
 */
export function renderGisButton(container: HTMLElement, options?: Partial<GoogleButtonConfig>) {
  if (!window.google?.accounts?.id || !container) return;
  if ((container as HTMLElement & { __gisButtonRendered?: boolean }).__gisButtonRendered) return;

  window.google.accounts.id.renderButton(container, {
    theme: 'outline',
    size: 'large',
    width: '320',
    shape: 'pill',
    ...options
  });

  (container as HTMLElement & { __gisButtonRendered?: boolean }).__gisButtonRendered = true;
}

export function resolvePostGoogleAuthRoute(
  result: OnboardingInitResponse | { user?: { isOnboarded?: boolean } } | void | null,
  user: User | { isOnboarded?: boolean } | null
): string {
  if (!result && !user) return '/dashboard';
  
  // result can be OnboardingInitResponse or AuthResponse-like
  const isPending = (result as OnboardingInitResponse)?.needsOnboarding === true;
  if (isPending) return '/onboarding';

  // Check user object in result or direct user object
  const resultUser = result && typeof result === 'object' && 'user' in result 
    ? (result as { user?: { isOnboarded?: boolean } }).user 
    : undefined;
  if (resultUser?.isOnboarded === false) return '/onboarding';
  if (user?.isOnboarded === false) return '/onboarding';

  return '/dashboard';
}

// Legacy class export for backwards compatibility if needed
export const googleOAuthService = {
  async renderSignInButton(elId: string, cb: (response: CredentialResponse) => void, opts: Partial<GoogleButtonConfig>) {
    const el = document.getElementById(elId);
    if (!el) return;
    await ensureGisInitialized({ callback: cb });
    renderGisButton(el, opts);
  },
  async renderSignUpButton(elId: string, cb: (response: CredentialResponse) => void, opts: Partial<GoogleButtonConfig>) {
    const el = document.getElementById(elId);
    if (!el) return;
    await ensureGisInitialized({ callback: cb });
    renderGisButton(el, { ...opts, text: 'signup_with' });
  },
  async signOut(email: string): Promise<void> {
    return new Promise((resolve) => {
      window.google?.accounts?.id.revoke(email, () => resolve());
    });
  }
};
export default googleOAuthService;
