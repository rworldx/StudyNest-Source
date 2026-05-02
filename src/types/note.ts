export interface NoteAuthor {
  id: string;
  _id?: string;
  username: string;
  nickname?: string;
  profileImage?: string;
}

export interface CommentAuthor {
  id: string;
  _id?: string;
  username: string;
  nickname?: string;
  profileImage?: string;
  avatar?: string;
}

export interface NoteComment {
  id: string;
  _id?: string;
  content: string;
  author: CommentAuthor;
  noteId: string;
  createdAt: string | Date;
  likeCount?: number;
  likedByMe?: boolean;
  replies?: NoteComment[];
}

export interface Note {
  id: string;
  userId?: string;
  userName: string;
  userAvatar?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'photo' | 'video' | 'document' | string;
  mediaUrls?: string[]; // Support for multiple media (up to 4)
  mediaTypes?: string[]; // Corresponding types for each media
  timestamp: Date | string;
  isViewed?: boolean;
  visibility: 'public' | 'partners' | 'only_me' | 'specific' | string;
  specificUsers?: string[];
  allowedUserIds?: string[];
  viewCount?: number;
  likeCount?: number;
  likedByMe?: boolean;
  commentCount?: number;
  likes?: number; // Legacy/frontend alias
  comments?: NoteComment[];
  shares?: number;
  isLiked?: boolean;
  author?: NoteAuthor | string;
  username?: string;
  createdAt?: string | Date;
  publishedAt?: string | Date;
}
