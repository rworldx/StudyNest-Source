const MAX_CONVERSATIONS = 20;
const MAX_MESSAGES_PER_CONV = 30;
const TRIM_CONVERSATIONS = 10;
const TRIM_MESSAGES = 20;

function isDataUri(s: unknown): boolean {
  return typeof s === 'string' && s.startsWith('data:');
}

function sanitizeMessages(messages: unknown[]): Record<string, unknown>[] {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-MAX_MESSAGES_PER_CONV).map((msg) => {
    const clean = { ...(msg as Record<string, unknown>) };
    if (isDataUri(clean.imageUrl)) delete clean.imageUrl;
    if (isDataUri(clean.image)) delete clean.image;
    delete clean.attachments;
    if (typeof clean.content === 'string' && clean.content.length > 0) {
      if (clean.content.length > 10000) {
        clean.content = clean.content.slice(0, 10000);
      }
    }
    return clean;
  });
}

function sanitizeConversations(convs: unknown[], maxConvs: number, maxMsgs: number): Record<string, unknown>[] {
  if (!Array.isArray(convs)) return [];
  return convs.slice(0, maxConvs).map((c) => {
    const conv = c as Record<string, unknown>;
    return {
      ...conv,
      messages: sanitizeMessages((conv.messages as unknown[])?.slice(-maxMsgs) ?? []),
    };
  });
}

export function safeSetJSON(key: string, value: unknown): boolean {
  try {
    let data = value;
    if (Array.isArray(data)) {
      data = sanitizeConversations(data, MAX_CONVERSATIONS, MAX_MESSAGES_PER_CONV);
    }
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (e: unknown) {
    if (e instanceof Error) {
      const err = e as Error & { name?: string; code?: number };
      if (err.name === 'QuotaExceededError' || err.code === 22) {
        try {
          const trimmed = Array.isArray(value)
            ? sanitizeConversations(value as Record<string, unknown>[], TRIM_CONVERSATIONS, TRIM_MESSAGES)
            : value;
          localStorage.setItem(key, JSON.stringify(trimmed));
          return true;
        } catch {
          // failed to save trimmed
        }
      }
    }
    if (import.meta.env.DEV && e instanceof Error) {
      console.warn(`[safeStorage] Failed to write "${key}":`, e.message);
    }
    return false;
  }
}

export function safeSetMessages(key: string, messages: unknown[], maxMessages: number = 50, useSession: boolean = false): boolean {
  try {
    const storage = useSession ? sessionStorage : localStorage;
    const sanitized = sanitizeMessages(messages).slice(-maxMessages);
    storage.setItem(key, JSON.stringify(sanitized));
    return true;
  } catch (e: unknown) {
    if (e instanceof Error && (e.name === 'QuotaExceededError' || (e as { code?: number }).code === 22)) {
      try {
        const storage = useSession ? sessionStorage : localStorage;
        const extremePruned = sanitizeMessages(messages).slice(-Math.floor(maxMessages / 2));
        storage.setItem(key, JSON.stringify(extremePruned));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

export function safeGetJSON<T>(key: string, fallback: T, useSession: boolean = false): T {
  try {
    const storage = useSession ? sessionStorage : localStorage;
    const raw = storage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
