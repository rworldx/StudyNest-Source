import axios from 'axios';
import { API_BASE_URL } from './config';

// Create axios instance with default config
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Separate client for token refresh (avoids interceptor loops)
export const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Debug: surface the resolved API base URL to help troubleshoot network issues
if (import.meta.env.DEV) {
  console.log('API Base URL:', API_BASE_URL);
}
