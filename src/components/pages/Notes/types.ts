import { Note, NoteComment, NoteAuthor } from '../../../types';

export interface ExtendedNote extends Note {
  likes?: number;
  comments?: NoteComment[];
  commentCount?: number;
  shares?: number;
  isLiked?: boolean;
  viewCount?: number;
  username?: string;
  author?: NoteAuthor | string;
  status?: 'posting' | 'failed' | 'posted';
  clientGeneratedId?: string;
}

export interface VisibilityOption {
  value: 'public' | 'partners' | 'specific' | 'only_me';
  label: string;
  icon: string;
  description: string;
}

export interface CreateNoteState {
  content: string;
  mediaUrl: string;
  mediaType: 'photo' | 'video' | 'document' | '';
  mediaUrls: string[];
  mediaTypes: string[];
  visibility: 'public' | 'partners' | 'only_me' | 'specific';
  specificUsers: string[];
}
