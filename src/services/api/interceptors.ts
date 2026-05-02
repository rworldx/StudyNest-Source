import { apiClient, refreshClient } from './client';
import { normalizePath, getDeviceId } from './config';
import { normalizeBackendUser } from './mappers/users.mapper';
import { getFriendlyError } from '../../utils/errors';
import type { BackendUser } from './types/backend';
import type { BackendResponse } from './types/common';

// ── Request Interceptor ─────────────────────────────────────────────────────

apiClient.interceptors.request.use(
  (config) => {
    // Normalize path to prevent /api/api
    if (config.url) {
      config.url = normalizePath(config.url);
    }
    const token = localStorage.getItem('studynest_token');
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Always attach stable device ID for session/security tracking
    config.headers['X-Device-Id'] = getDeviceId();
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ── Response Interceptor & Token Refresh ────────────────────────────────────

let isRefreshingToken = false;
let refreshSubscribers: Array<(token: string) => void> = [];

const subscribeTokenRefresh = (cb: (token: string) => void) => {
  refreshSubscribers.push(cb);
};

const onRefreshed = (token: string) => {
  refreshSubscribers.forEach(cb => cb(token));
  refreshSubscribers = [];
};

let isForceLogoutTriggered = false;

const triggerForcedLogout = (reason: string) => {
  if (isForceLogoutTriggered) return;
  isForceLogoutTriggered = true;

  // Clear core storage immediately to prevent concurrent requests from proceeding
  localStorage.removeItem('studynest_token');
  localStorage.removeItem('studynest_user');
  localStorage.removeItem('studynest_refresh_token');

  window.dispatchEvent(new CustomEvent('auth:forced-logout', { detail: { reason } }));

  // Reset guard after navigation is expected to have occurred
  setTimeout(() => { isForceLogoutTriggered = false; }, 2000);
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config || {};
    const status = error.response?.status;
    const errorCode = error.response?.data?.error?.code;

    // Check for explicit session termination codes from the backend
    const isImmediateLogout = ['SESSION_REVOKED', 'SESSION_INVALID', 'INVALID_REFRESH_TOKEN'].includes(errorCode);

    // Attempt refresh flow on 401 (skip auth endpoints where 401 means bad credentials, not expired token)
    const reqUrl = String(originalRequest.url || '');
    const isAuthEndpoint = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/refresh') || reqUrl.includes('/auth/signup') || reqUrl.includes('/auth/register');
    const isStreakTick = reqUrl.includes('/users/streak/tick') || reqUrl.includes('/streak/tick');

    // Safety: Never auto-retry on 429 Rate Limit
    if (status === 429) {
      return Promise.reject(error);
    }

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      // If the backend explicitly says the session is revoked/invalid, abort refresh attempt
      // For streak ticks, just silently fail — don't trigger forced logout
      if (isImmediateLogout) {
        if (!isStreakTick) triggerForcedLogout('session_revoked');
        return Promise.reject(error);
      }

      const existingRefreshToken = localStorage.getItem('studynest_refresh_token');
      if (!existingRefreshToken) {
        if (!isStreakTick) triggerForcedLogout('session_expired');
        return Promise.reject(error);
      }

      if (isRefreshingToken) {
        // Queue the request until refresh completes
        return new Promise((resolve, reject) => {
          subscribeTokenRefresh((newToken: string) => {
            try {
              originalRequest.headers = originalRequest.headers || {};
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              resolve(apiClient(originalRequest));
            } catch (e) {
              reject(e);
            }
          });
        });
      }

      try {
        isRefreshingToken = true;
        const resp = await refreshClient.post<BackendResponse<BackendUser>>('/auth/refresh', { refreshToken: existingRefreshToken });
        if (resp.data?.success && resp.data?.token) {
          const newToken = resp.data.token;
          localStorage.setItem('studynest_token', newToken);
          // Optionally update stored user with resp.data.user if present
          if (resp.data.user) {
            const normalized = normalizeBackendUser(resp.data.user);
            localStorage.setItem('studynest_user', JSON.stringify(normalized));
          }
          onRefreshed(newToken);
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        }
        // Failed to refresh
        triggerForcedLogout('refresh_failed');
        return Promise.reject(error);
      } catch (refreshError) {
        // Clear stored auth on refresh failure
        triggerForcedLogout('refresh_failed');
        return Promise.reject(refreshError);
      } finally {
        isRefreshingToken = false;
      }
    }

    const apiError = (error as { response?: { data?: { error?: { code?: string }; message?: string } } }).response?.data?.error || (error as { response?: { data?: unknown } }).response?.data;

    if (import.meta.env.DEV) {
      const isValidationError = (error as { response?: { status?: number } }).response?.status === 400 || (apiError as { code?: string })?.code === 'VALIDATION_ERROR';

      if (isValidationError) {
        console.groupCollapsed(`%c[StudyNest API ${status}] Validation Error`, 'color: #f87171; font-weight: bold;');
        console.error('Payload:', (error as { config?: { data?: unknown } }).config?.data ? (typeof (error as { config?: { data?: unknown } }).config?.data === 'string' ? JSON.parse((error as { config?: { data?: string } }).config?.data || '{}') : (error as { config?: { data?: unknown } }).config?.data) : null);
        console.error('Response:', apiError);
        console.groupEnd();
      } else {
        console.error('[StudyNest API Error]', {
          url: (error as { config?: { url?: string } }).config?.url,
          method: (error as { config?: { method?: string } }).config?.method,
          status: status,
          code: (apiError as { code?: string })?.code,
          message: (error as Error).message,
        });
      }
    }

    // Attach friendly error — every catch block gets error.friendly ready to use
    const friendly = getFriendlyError(error);

    // Create enhanced error object with field information + friendly message
    const enhancedError = {
      ...error,
      friendly,
      fieldErrors: error.response?.data?.error ? {
        field: error.response.data.error.field,
        message: error.response.data.error.message
      } : null
    };

    return Promise.reject(enhancedError);
  }
);

// Force interceptor registration by importing this module
export {};
