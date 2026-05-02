import type { User } from '../../../types';
import { apiClient } from '../client';
import { getDeviceId } from '../config';
import { normalizeBackendUser } from '../mappers/users.mapper';

import type { BackendResponse, ApiResponse, UserHints } from '../types/common';
import type {
  LoginCredentials,
  RegisterData,
  AuthResponse,
  OnboardingInitResponse,
  OnboardingCompleteResponse,
  GoogleAuthData,
} from '../types/auth';

// ── Authentication Service ──────────────────────────────────────────────────

export class AuthService {
  async login(credentials: LoginCredentials): Promise<AuthResponse | { requires2FA: boolean; tempToken: string }> {
    const payload = { ...credentials, deviceId: getDeviceId() };
    const response = await apiClient.post('/auth/login', payload);
    if (response.data.requires2FA) {
      return { requires2FA: true, tempToken: response.data.tempToken };
    }
    if (response.data.success) {
      const { token, user, refreshToken } = response.data;
      const normalizedUser = normalizeBackendUser(user);
      localStorage.setItem('studynest_token', token);
      localStorage.setItem('studynest_user', JSON.stringify(normalizedUser));
      if (refreshToken) {
        localStorage.setItem('studynest_refresh_token', refreshToken);
      }
      return { user: normalizedUser, token, refreshToken };
    }
    throw new Error(response.data.error?.message || 'Login failed');
  }

  async register(userData: RegisterData): Promise<OnboardingInitResponse> {
    const payload = { ...userData, deviceId: getDeviceId() };
    const response = await apiClient.post('/auth/register', payload);
    if (response.data.success) {
      const { onboardingToken, pendingId } = response.data.data;
      localStorage.setItem('studynest_onboarding_token', onboardingToken);
      return {
        onboardingToken,
        pendingId,
        needsOnboarding: true,
        completedSteps: response.data.data.completedSteps || [],
      };
    }
    throw new Error(response.data.error?.message || 'Registration failed');
  }

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      console.error('Logout error');
    } finally {
      localStorage.removeItem('studynest_token');
      localStorage.removeItem('studynest_user');
    }
  }

  async getCurrentUser(): Promise<User> {
    const response = await apiClient.get('/auth/me');
    if (response.data.success) {
      return normalizeBackendUser(response.data.data.user);
    }
    throw new Error(response.data.error?.message || 'Failed to get current user');
  }

  async checkUsername(username: string): Promise<{ available: boolean; message: string }> {
    const response = await apiClient.get(`/auth/check-username/${username}`);
    return {
      available: response.data.available,
      message: response.data.message
    };
  }

  async verifyOTP(email: string, otp: string): Promise<{ message: string }> {
    const response = await apiClient.post('/auth/verify-otp', { email, otp });
    return { message: response.data.message };
  }

  async checkUsernameExists(username: string): Promise<BackendResponse<UserHints>> {
    const response = await apiClient.post<BackendResponse<UserHints>>('/auth/check-username-exists', { username });
    return response.data;
  }

  async forgotPassword(username: string, contact: string, contactType: 'email' | 'phone'): Promise<BackendResponse<void>> {
    const response = await apiClient.post<BackendResponse<void>>('/auth/forgot-password', { username, contact, contactType });
    return response.data;
  }

  async resetPassword(username: string, contact: string, contactType: 'email' | 'phone', otp: string, newPassword: string): Promise<BackendResponse<void>> {
    const response = await apiClient.post<BackendResponse<void>>('/auth/reset-password', { username, contact, contactType, otp, newPassword });
    return response.data;
  }

  // 2FA Methods
  async request2FAEnable(password: string): Promise<BackendResponse<void>> {
    const response = await apiClient.post<BackendResponse<void>>('/auth/2fa/enable/request', { password });
    return response.data;
  }

  async verify2FAEnable(otp: string): Promise<{ success: boolean; message: string; backupCodes: string[] }> {
    const response = await apiClient.post('/auth/2fa/enable/verify', { otp });
    return response.data;
  }

  async disable2FA(password: string, code: string): Promise<BackendResponse<void>> {
    const response = await apiClient.post<BackendResponse<void>>('/auth/2fa/disable', { password, code });
    return response.data;
  }

  async verify2FALogin(tempToken: string, code: string, trustDevice: boolean): Promise<AuthResponse> {
    const response = await apiClient.post('/auth/2fa/login/verify', { tempToken, code, trustDevice });
    if (response.data.success) {
      const { token, user, refreshToken } = response.data;
      const normalizedUser = normalizeBackendUser(user);
      localStorage.setItem('studynest_token', token);
      localStorage.setItem('studynest_user', JSON.stringify(normalizedUser));
      if (refreshToken) {
        localStorage.setItem('studynest_refresh_token', refreshToken);
      }
      return { user: normalizedUser, token, refreshToken };
    }
    throw new Error(response.data.error?.message || '2FA Verification failed');
  }

  async request2FALogin(tempToken: string): Promise<BackendResponse<void>> {
    const response = await apiClient.post<BackendResponse<void>>('/auth/2fa/login/request', { tempToken });
    return response.data;
  }

  async refreshToken(): Promise<string> {
    const refreshToken = localStorage.getItem('studynest_refresh_token');
    const response = await apiClient.post('/auth/refresh', { refreshToken });
    if (response.data?.success && response.data?.token) {
      const token = response.data.token as string;
      localStorage.setItem('studynest_token', token);
      return token;
    }
    throw new Error(response.data?.error?.message || 'Token refresh failed');
  }

  // Google OAuth Authentication
  async loginWithGoogle(googleAuthData: GoogleAuthData): Promise<AuthResponse | OnboardingInitResponse> {
    const payload = { token: googleAuthData.credential, deviceId: getDeviceId() };
    const response = await apiClient.post('/auth/google', payload);
    if (response.data.success) {
      const data = response.data.data;
      if (data.needsOnboarding) {
        localStorage.setItem('studynest_onboarding_token', data.onboardingToken);
        return {
          onboardingToken: data.onboardingToken,
          pendingId: data.pendingId,
          needsOnboarding: true,
          completedSteps: data.completedSteps || [],
          googleProfile: data.googleProfile,
        } as OnboardingInitResponse;
      }
      const normalizedUser = normalizeBackendUser(data.user);
      localStorage.setItem('studynest_token', data.token);
      localStorage.setItem('studynest_user', JSON.stringify(normalizedUser));
      if (data.refreshToken) {
        localStorage.setItem('studynest_refresh_token', data.refreshToken);
      }
      return { user: normalizedUser, token: data.token, refreshToken: data.refreshToken };
    }
    throw new Error(response.data.error?.message || 'Google login failed');
  }

  async registerWithGoogle(googleAuthData: GoogleAuthData & { username?: string }): Promise<OnboardingInitResponse | AuthResponse> {
    const payload = { token: googleAuthData.credential, deviceId: getDeviceId() };
    const response = await apiClient.post('/auth/google', payload);
    if (response.data.success) {
      const data = response.data.data;
      if (data.needsOnboarding) {
        localStorage.setItem('studynest_onboarding_token', data.onboardingToken);
        return {
          onboardingToken: data.onboardingToken,
          pendingId: data.pendingId,
          needsOnboarding: true,
          completedSteps: data.completedSteps || [],
          googleProfile: data.googleProfile,
        } as OnboardingInitResponse;
      }
      const normalizedUser = normalizeBackendUser(data.user);
      localStorage.setItem('studynest_token', data.token);
      localStorage.setItem('studynest_user', JSON.stringify(normalizedUser));
      if (data.refreshToken) {
        localStorage.setItem('studynest_refresh_token', data.refreshToken);
      }
      return { user: normalizedUser, token: data.token, refreshToken: data.refreshToken };
    }
    throw new Error(response.data.error?.message || 'Google registration failed');
  }

  // ── Onboarding API (staged registration) ──────────────────────────
  private getOnboardingHeaders() {
    const token = localStorage.getItem('studynest_onboarding_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async onboardingStep(step: number, draft: Record<string, unknown>): Promise<{ completedSteps: number[]; draft: Record<string, unknown> }> {
    const response = await apiClient.patch<BackendResponse<{ completedSteps: number[]; draft: Record<string, unknown> }>>(`/onboarding/step/${step}`, { draft }, { headers: this.getOnboardingHeaders() });
    if (response.data.success && response.data.data) return response.data.data;
    throw new Error(response.data.error?.message || 'Failed to save step');
  }

  async onboardingComplete(deviceId?: string): Promise<OnboardingCompleteResponse> {
    const response = await apiClient.post('/onboarding/complete', { deviceId: deviceId || getDeviceId() }, { headers: this.getOnboardingHeaders() });
    if (response.data.success) {
      const { token, refreshToken, user } = response.data.data;
      const normalizedUser = normalizeBackendUser(user);
      localStorage.removeItem('studynest_onboarding_token');
      localStorage.setItem('studynest_token', token);
      localStorage.setItem('studynest_user', JSON.stringify(normalizedUser));
      if (refreshToken) localStorage.setItem('studynest_refresh_token', refreshToken);
      return { token, refreshToken, user: normalizedUser };
    }
    throw new Error(response.data.error?.message || 'Failed to complete registration');
  }

  async onboardingStatus(): Promise<{ email: string; provider: string; emailVerified: boolean; completedSteps: number[]; draft: Record<string, unknown>; googleProfile?: { name?: string; picture?: string } }> {
    const token = localStorage.getItem('studynest_onboarding_token');
    if (!token) {
      throw new Error('No onboarding token found');
    }
    const response = await apiClient.get('/onboarding/status', { headers: this.getOnboardingHeaders() });
    if (response.data.success) return response.data.data;
    throw new Error(response.data.error?.message || 'Failed to get status');
  }

  async onboardingCheckUsername(username: string): Promise<{ available: boolean; message: string }> {
    const response = await apiClient.post('/onboarding/check-username', { username }, { headers: this.getOnboardingHeaders() });
    return { available: response.data.available, message: response.data.message };
  }

  async linkGoogleAccount(credential: string): Promise<User> {
    const response = await apiClient.post('/auth/google/link', { credential });
    if (response.data?.success && response.data?.user) {
      const normalized = normalizeBackendUser(response.data.user);
      localStorage.setItem('studynest_user', JSON.stringify(normalized));
      return normalized;
    }
    throw new Error(response.data?.error?.message || 'Failed to link Google account');
  }

  async unlinkGoogleAccount(): Promise<User> {
    const response = await apiClient.post('/auth/google/unlink');
    if (response.data?.success && response.data?.user) {
      const normalized = normalizeBackendUser(response.data.user);
      localStorage.setItem('studynest_user', JSON.stringify(normalized));
      return normalized;
    }
    throw new Error(response.data?.error?.message || 'Failed to unlink Google account');
  }

  // Email Verification
  async sendEmailVerification(): Promise<void> {
    const response = await apiClient.post<ApiResponse>('/auth/send-email-verification');
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to send verification code');
    }
  }

  async verifyEmail(otp: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>('/auth/verify-email', { otp });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to verify email');
    }
  }

  async verifyExistingEmail(otp: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>('/auth/verify-email', { otp });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to verify email');
    }
  }

  // Email/Phone/Password Change with OTP
  async requestEmailChange(currentPassword: string, newEmail: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>('/auth/request-email-change', { currentPassword, newEmail });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to request email change');
    }
  }

  async confirmEmailChange(otp: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>('/auth/confirm-email-change', { otp });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to confirm email change');
    }
  }

  // Phone Management
  async requestPhoneVerification(phone: string): Promise<BackendResponse<{ cooldownSeconds?: number }>> {
    const response = await apiClient.post<BackendResponse<{ cooldownSeconds?: number }>>('/phone/request', { phone });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to send verification code');
    }
    return response.data;
  }

  async verifyPhone(otp: string): Promise<BackendResponse<{ phoneNumber?: string }>> {
    const response = await apiClient.post<BackendResponse<{ phoneNumber?: string }>>('/phone/verify', { otp });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Invalid or expired code');
    }
    return response.data;
  }

  async removePhone(): Promise<void> {
    const response = await apiClient.delete<ApiResponse>('/phone/remove');
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to remove phone number');
    }
  }

  async getPhoneStatus(): Promise<BackendResponse<{ lastSentAt?: string; cooldownRemaining?: number }>> {
    const response = await apiClient.get<BackendResponse<{ lastSentAt?: string; cooldownRemaining?: number }>>('/phone/status');
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to get status');
    }
    return response.data;
  }

  // Legacy compatibility
  async requestPhoneChange(_currentPassword: string, newPhone: string): Promise<void> {
    return this.requestPhoneVerification(newPhone) as unknown as Promise<void>;
  }

  async confirmPhoneChange(otp: string): Promise<void> {
    return this.verifyPhone(otp) as unknown as Promise<void>;
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const response = await apiClient.post<ApiResponse>('/auth/change-password', { currentPassword, newPassword });
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Failed to change password');
    }
  }

  async deleteAccount(reason?: string): Promise<void> {
    const response = await apiClient.delete('/auth/account', { data: { reason } });
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to delete account');
    }
  }

  async verifyPasswordResetOTP(usernameOrEmail: string, otp: string): Promise<boolean> {
    try {
      const response = await apiClient.post('/auth/verify-reset-otp', { usernameOrEmail, otp });
      return response.data.success;
    } catch {
      return false;
    }
  }

  // Login Activity & Sessions
  async getLoginSessions(): Promise<unknown[]> {
    const response = await apiClient.get('/auth/sessions');
    if (response.data?.success) {
      return response.data.data || [];
    }
    throw new Error(response.data?.error?.message || 'Failed to get login sessions');
  }

  async terminateSession(sessionId: string): Promise<void> {
    const response = await apiClient.delete(`/auth/sessions/${sessionId}`);
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to terminate session');
    }
  }

  async terminateOtherSessions(): Promise<void> {
    const response = await apiClient.delete('/auth/sessions/others');
    if (!response.data?.success) {
      throw new Error(response.data?.error?.message || 'Failed to terminate other sessions');
    }
  }

  async toggleSessionTrust(sessionId: string): Promise<boolean> {
    const response = await apiClient.patch(`/auth/sessions/${sessionId}/trust`);
    if (response.data?.success) {
      return response.data.isTrusted;
    }
    throw new Error(response.data?.error?.message || 'Failed to toggle session trust');
  }
}
