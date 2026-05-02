// ── API Configuration ───────────────────────────────────────────────────────

// Use import.meta.env directly so Vite statically replaces at build time
// VITE_API_BASE_URL should end with "/api", e.g. https://studynest-backend-4cfz.onrender.com/api
// If the env var is set WITHOUT "/api" suffix, we append it automatically.
const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string) || '';
export const API_BASE_URL = rawBaseUrl
  ? (rawBaseUrl.endsWith('/api') ? rawBaseUrl : `${rawBaseUrl.replace(/\/$/, '')}/api`)
  : '/api';

// Helper to normalize API paths and prevent common errors like double /api/api
export const normalizePath = (path: string): string => {
  if (!path) return '';
  let p = path.startsWith('/') ? path : `/${path}`;

  // Rule 1: Literal prevention of /api/api
  if (p.startsWith('/api/api/')) {
    const original = p;
    p = p.replace(/^\/api\/api\//, '/api/');
    if (import.meta.env.DEV) {
      console.warn(`[ApiService] normalizePath corrected double-api prefix: "${original}" -> "${p}"`);
    }
  }

  // Rule 2: If baseURL already ends with /api, and path starts with /api,
  // axios will double it. We strip it from the path to ensure only one /api exists.
  if (API_BASE_URL.endsWith('/api') && p.startsWith('/api/')) {
    const original = p;
    p = p.replace(/^\/api\//, '/');
    if (import.meta.env.DEV) {
      console.warn(`[ApiService] normalizePath stripped redundant /api prefix to prevent /api/api: "${original}" -> "${p}"`);
    }
  }

  return p;
};

// Stable device identification for session management
export function getDeviceId(): string {
  let deviceId = localStorage.getItem('studynest_device_id');
  if (!deviceId) {
    deviceId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
    localStorage.setItem('studynest_device_id', deviceId);
  }
  return deviceId;
}
