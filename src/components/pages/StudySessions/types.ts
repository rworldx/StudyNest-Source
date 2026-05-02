// src/components/pages/StudySessions/types.ts

export interface CreateSessionData {
  title: string;
  subject: string;
  description: string;
  date: string;
  time: string;
  hours: string;
  minutes: string;
  seconds: string;
  type: 'public' | 'partners' | 'specific';
  specificUsers: string[];
}

export type MainSection = 'public' | 'partner' | 'my-sessions';
export type SubTab = 'active' | 'upcoming' | 'past';

export interface SessionData {
  title: string;
  subject: string;
  description: string;
  date: string;
  time: string;
  duration: string;
  type: 'public' | 'partner' | 'private';
  hostId: string;
  host?: {
    _id: string;
    username: string;
    nickname: string;
    profileImage?: string;
  };
  maxParticipants?: number;
}

export interface SessionFilters {
  subject: string;
  date: string;
}
