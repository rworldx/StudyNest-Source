import { User } from '../types';
import { RegisterData, GoogleAuthData, OnboardingInitResponse } from '../services/api';

export interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (usernameOrEmail: string, password: string) => Promise<void | { requires2FA: boolean; tempToken: string }>;
  verify2FALogin: (tempToken: string, code: string, trustDevice: boolean) => Promise<void>;
  signup: (userData: RegisterData) => Promise<OnboardingInitResponse>;
  loginWithGoogle: (googleAuthData: GoogleAuthData) => Promise<void | OnboardingInitResponse>;
  signupWithGoogle: (googleAuthData: GoogleAuthData & { username?: string }) => Promise<void | OnboardingInitResponse>;
  linkGoogleAccount: (credential: string) => Promise<void>;
  unlinkGoogleAccount: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<User | undefined>;
  updateUser: (next: Partial<User> | User) => void;
  setToken: (token: string | null) => void;
  refreshUser: (force?: boolean) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  fieldErrors: { [key: string]: string | null };
  clearError: () => void;
  clearFieldError: (field: string) => void;
  getFieldError: (field: string) => string | null;
}
