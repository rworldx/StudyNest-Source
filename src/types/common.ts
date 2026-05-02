export interface Notification {
  id: string;
  type: string;
  title: string;
  content: string;
  timestamp: string | Date; // ISO or Date
  isRead: boolean;
  actionUrl?: string;
  actor?: {
    id: string;
    username: string;
    nickname?: string;
    avatar?: string;
    profileImage?: string; // Legacy alias
  } | null;
  meta?: Record<string, unknown>;
  // Legacy fields for backward compatibility with NotificationsDropdown.tsx
  message?: string;
  metadata?: Record<string, unknown>;
  _id?: string; // Legacy ID
  createdAt?: string; // Legacy timestamp for dropdown
}

export interface Pagination {
  nextCursor?: string | null;
  hasMore: boolean;
  total?: number;
}
