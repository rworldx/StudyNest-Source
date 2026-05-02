import { User } from './user';

export interface SessionParticipant {
  user: User | string;
  joinedAt?: string;
  leftAt?: string | null;
}

export interface StudySession {
  id: string;
  _id?: string;
  title: string;
  subject: string;
  description: string;
  type: 'public' | 'partners' | 'specific';
  date: string; // Legacy/Display YYYY-MM-DD
  time: string; // Legacy/Display HH:mm
  duration: string; // Legacy/Display HH:mm:ss
  scheduledFor?: string | Date; // Canonical ISO source
  durationMinutes?: number; // Canonical duration source
  creator: {
    id: string;
    username: string;
    nickname?: string;
    profileImage?: string;
  };
  host: {
    id: string;
    name: string;
    avatar?: string;
  };
  participants: SessionParticipant[];
  maxParticipants: number;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  isActive: boolean;
  dateError?: boolean;
  tags: string[];
  isRecurring?: boolean;
  recurringPattern?: string;
  sessionLink?: string;
  requirements: string[];
  materials: string[];
  createdAt?: string;
  updatedAt?: string;
}
