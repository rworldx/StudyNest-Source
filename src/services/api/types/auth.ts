import type { User } from '../../../types';

// ── Auth-specific Types ─────────────────────────────────────────────────────

export interface LoginCredentials {
  usernameOrEmail: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
}

export interface OnboardingInitResponse {
  onboardingToken: string;
  pendingId: string;
  needsOnboarding: true;
  completedSteps?: number[];
  googleProfile?: { name?: string; picture?: string };
}

export interface OnboardingStepData {
  draft: Record<string, unknown>;
}

export interface OnboardingCompleteResponse {
  token: string;
  refreshToken: string;
  user: User;
}

export interface GoogleAuthData {
  credential: string;
  email: string;
  name: string;
  avatar?: string;
  googleId: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  refreshToken?: string;
}
