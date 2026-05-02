import { apiClient } from '../client';
import type { ApiResponse } from '../types/common';

// ── AI Assistant Service ────────────────────────────────────────────────────

export class AIService {
  async sendAIMessage(message: string, history: Array<{ type: string, content: string }> = [], options?: { meetingContext?: Record<string, unknown> }) {
    // 1. Guard against persistent cooldown
    try {
      const userStr = localStorage.getItem('studynest_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const lockUntil = localStorage.getItem(`ai_lock_until_${user._id || user.id}`);
        if (lockUntil) {
          const lockTime = parseInt(lockUntil, 10);
          if (Date.now() < lockTime) {
            const remaining = Math.ceil((lockTime - Date.now()) / 1000);
            const error = new Error('AI is in cooldown') as Error & { code?: string; retryAfterSeconds?: number };
            error.code = 'AI_COOLDOWN';
            error.retryAfterSeconds = remaining;
            throw error;
          }
        }
      }
    } catch (e: unknown) {
      if (typeof e === 'object' && e !== null && 'code' in e && (e as { code: string }).code === 'AI_COOLDOWN') throw e;
      // otherwise ignore storage parse/read errors
    }

    try {
      const mappedHistory = history.map(item => ({
        role: item.type === 'ai' ? 'assistant' : 'user',
        content: item.content
      }));

      const payload: Record<string, unknown> = { message, history: mappedHistory };
      if (options?.meetingContext) {
        payload.meetingContext = options.meetingContext;
      }

      const response = await apiClient.post('/ai/chat', payload);
      return response.data;
    } catch (error: unknown) {
      console.error('AI chat error:', error);
      throw error;
    }
  }

  async analyzeAIFile(file: File): Promise<{ filename: string; summary?: string; key_topics?: string[]; suggestions?: string[] }> {
    const form = new FormData();
    form.append('file', file);
    const response = await apiClient.post('/ai/analyze-file', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    if (response.data?.success) {
      return response.data.data || response.data.analysis || {};
    }
    throw new Error(response.data?.error?.message || 'File analysis failed');
  }

  async generateAITitle(messages: { role: string; content: string }[]): Promise<string> {
    // Persistent cooldown check
    try {
      const userStr = localStorage.getItem('studynest_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        const lockUntil = localStorage.getItem(`ai_lock_until_${user._id || user.id}`);
        if (lockUntil && Date.now() < parseInt(lockUntil, 10)) {
          return '';
        }
      }
    } catch (e) {
      console.warn('AI lock check failed:', e);
    }

    try {
      const response = await apiClient.post<ApiResponse<{ title: string }>>('/ai/generate-title', { messages });
      if (response.data?.success && response.data.data?.title) {
        return response.data.data.title;
      }
    } catch {
      // Fallback handled by caller
    }
    return '';
  }
}
