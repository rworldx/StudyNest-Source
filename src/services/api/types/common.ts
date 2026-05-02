// ── Common API Response & Error Types ───────────────────────────────────────

export interface BackendResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    field?: string;
    details?: unknown;
  };
  // Some legacy endpoints return results at top level
  user?: T;
  users?: T;
  token?: string;
  partners?: T;
  messages?: T;
  notes?: T;
  session?: T;
  sessions?: T;
  note?: T;
  comment?: T;
  comments?: T;
  meeting?: T;
  meetings?: T;
  conversation?: T;
  conversationId?: string;
  count?: number;
  total?: number;
  pagination?: {
    total?: number;
    page?: number;
    limit?: number;
    hasMore?: boolean;
    nextCursor?: string | null;
  };
}

export interface UserHints {
  hasEmail: boolean;
  hasPhone: boolean;
  emailHint?: string;
  phoneHint?: string;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    field?: string;
    details?: unknown;
  };
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown[];
  };
}
