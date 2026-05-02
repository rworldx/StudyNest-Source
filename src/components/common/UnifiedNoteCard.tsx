import React, { useMemo, useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import LikeButton from '../ui/LikeButton.tsx';
import MediaGrid, { MediaItem } from './MediaGrid';
import ExpandableText from '../ui/ExpandableText';
import UniversalShareModal from './UniversalShareModal';

export type UnifiedNote = {
  id: string;
  userId?: string;
  userName: string;
  username?: string;
  userAvatar?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'photo' | 'video' | 'document' | string;
  mediaUrls?: string[]; // Support for multiple media
  mediaTypes?: string[]; // Support for multiple media types
  timestamp: Date | string;
  visibility: 'public' | 'partners' | 'specific' | string;
  likes?: number;
  comments?: import('../../types').NoteComment[];
  commentCount?: number;
  shares?: number;
  viewCount?: number;
  isLiked?: boolean;
  status?: 'posting' | 'failed' | 'posted';
};

export const UnifiedNoteCard: React.FC<{
  note: UnifiedNote;
  onOpenDetail?: () => void;
  onViewProfile?: (userId?: string, username?: string) => void;
  onShare?: () => void;
  onBookmarkClick?: () => void;
  onLikeToggle?: (noteId: string, state: { liked: boolean; likeCount: number }) => void;
  isBookmarked?: boolean;
  isOwner?: boolean;
  onDelete?: (id: string) => void;
  onRetry?: (note: UnifiedNote) => void;
}> = ({ note, onOpenDetail, onViewProfile, onShare, onBookmarkClick, onLikeToggle, isBookmarked, isOwner, onDelete, onRetry }) => {
  const { t } = useLanguage();
  const [shareStatus] = useState<'idle' | 'copied' | 'shared'>('idle');
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Handle share functionality
  const handleShare = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsShareModalOpen(true);
    if (onShare) onShare();
  };
  const timeAgo = useMemo(() => {
    if (note.status === 'posting') return t('common.posting') || 'Posting...';
    if (note.status === 'failed') return t('common.failed') || 'Failed';

    const now = new Date();
    const noteTime = new Date(note.timestamp);
    const diffMs = now.getTime() - noteTime.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffMins < 1) return t('time.justNow') || 'Just now';
    if (diffMins < 60) return (t('time.minutesAgo') || '{count}m ago').replace('{count}', String(diffMins));
    if (diffHours < 24) return (t('time.hoursAgo') || '{count}h ago').replace('{count}', String(diffHours));
    return (t('time.daysAgo') || '{count}d ago').replace('{count}', String(diffDays));
  }, [note.timestamp, note.status, t]);

  // Prepare media items for MediaGrid (images and videos only)
  const mediaItems: MediaItem[] = useMemo(() => {
    const items: MediaItem[] = [];

    // Support for multiple media (mediaUrls/mediaTypes)
    if (note.mediaUrls && note.mediaTypes) {
      for (let i = 0; i < Math.min(note.mediaUrls.length, 4); i++) {
        const url = note.mediaUrls[i];
        const type = note.mediaTypes[i];
        if (url && (type === 'photo' || type === 'video' || type === 'image')) {
          items.push({
            src: url,
            type: (type === 'photo' || type === 'image') ? 'image' : 'video'
          });
        }
      }
    }
    // Fallback to single media (mediaUrl/mediaType)
    else if (note.mediaUrl && (note.mediaType === 'photo' || note.mediaType === 'video' || note.mediaType === 'image')) {
      items.push({
        src: note.mediaUrl,
        type: (note.mediaType === 'photo' || note.mediaType === 'image') ? 'image' : 'video'
      });
    }

    return items;
  }, [note.mediaUrl, note.mediaType, note.mediaUrls, note.mediaTypes]);

  // Prepare document attachments (PDFs, Word, Excel, etc.)
  const documentAttachments = useMemo(() => {
    const docs: Array<{ url: string; type: string; name?: string }> = [];

    // Support for multiple media
    if (note.mediaUrls && note.mediaTypes) {
      for (let i = 0; i < note.mediaUrls.length; i++) {
        const url = note.mediaUrls[i];
        const type = note.mediaTypes[i];
        if (url && type === 'document') {
          docs.push({ url, type, name: `Document ${i + 1}` });
        }
      }
    }
    // Fallback to single media
    else if (note.mediaUrl && note.mediaType === 'document') {
      docs.push({ url: note.mediaUrl, type: note.mediaType, name: 'Document' });
    }

    return docs;
  }, [note.mediaUrl, note.mediaType, note.mediaUrls, note.mediaTypes]);

  // Get document icon based on file extension
  const getDocumentIcon = (url: string): string => {
    const ext = url.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'file-text';
    if (['doc', 'docx'].includes(ext || '')) return 'file-text';
    if (['xls', 'xlsx'].includes(ext || '')) return 'file-text';
    if (['ppt', 'pptx'].includes(ext || '')) return 'file-text';
    if (['zip', 'rar', '7z'].includes(ext || '')) return 'archive';
    return 'file-text';
  };

  const getDocumentName = (url: string): string => {
    const ext = url.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'PDF Document';
    if (['doc', 'docx'].includes(ext || '')) return 'Word Document';
    if (['xls', 'xlsx'].includes(ext || '')) return 'Excel Spreadsheet';
    if (['ppt', 'pptx'].includes(ext || '')) return 'PowerPoint Presentation';
    if (['zip', 'rar', '7z'].includes(ext || '')) return 'Compressed File';
    return 'Document';
  };

  return (
    <div className={`x-style-card ${note.status === 'posting' ? 'opacity-70 grayscale-[0.3]' : ''} ${note.status === 'failed' ? 'border-red-200 dark:border-red-900/30 bg-red-50/10' : ''}`}>
      {/* Clickable overlay for the entire card (only if onOpenDetail is provided) */}
      <div onClick={onOpenDetail || undefined} className={onOpenDetail ? "cursor-pointer" : ""}>
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="thread-container flex-shrink-0">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (onViewProfile) onViewProfile(note.userId, note.username);
                }}
                className="w-12 h-12 rounded-full glass-avatar flex items-center justify-center text-white font-semibold bg-gradient-brown overflow-hidden z-10 flex-shrink-0"
              >
                {note.userAvatar ? (
                  <img 
                    src={note.userAvatar} 
                    onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }}
                    alt={note.userName} 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  (note.userName || 'U')[0]?.toUpperCase()
                )}
              </button>
              {!onOpenDetail && (
                <div className="thread-line" />
              )}
            </div>
            <div className="flex-1 text-left min-w-0">
              <div className="mb-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="font-bold leading-tight truncate block max-w-full" style={{ color: 'var(--text-primary)' }}>{note.userName}</span>
                  <span className="text-xs flex-shrink-0" style={{ color: note.status === 'failed' ? '#ef4444' : 'var(--text-secondary)' }}>
                    · {timeAgo}
                    {note.status === 'failed' && (
                      <span className="ml-2 bg-red-500 text-white px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider animate-pulse">
                        {t('notes.statusFailed') || 'Failed'}
                      </span>
                    )}
                    {note.status === 'posting' && (
                      <span className="ml-2 bg-brown-500/50 text-white px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                        {t('notes.statusPosting') || 'Posting...'}
                      </span>
                    )}
                  </span>
                  <span className="text-xs flex items-center gap-1 px-2 py-0.5 rounded-full bg-brown-100 dark:bg-brown-700 text-brown-700 dark:text-brown-200 flex-shrink-0">
                    {note.visibility === 'public' && <Icon name="globe" className="h-3 w-3" />}
                    {note.visibility === 'partners' && <Icon name="users" className="h-3 w-3" />}
                    {note.visibility === 'specific' && <Icon name="lock" className="h-3 w-3" />}
                    <span className="capitalize text-xs font-medium">{note.visibility === 'public' ? t('notes.public') : note.visibility === 'partners' ? t('notes.partners') : note.visibility === 'specific' ? t('notes.specific') : (note.visibility as string)}</span>
                  </span>
                </div>
                {note.username && (
                  <div className="text-xs opacity-70 leading-tight truncate block max-w-full" style={{ color: 'var(--text-secondary)' }}>@{note.username}</div>
                )}
              </div>
              {/* Only show content if it's not empty or just whitespace */}
              {note.content && note.content.trim() && note.content.trim() !== '​' && (
                <div className="x-content">
                  <ExpandableText text={note.content} clampLines={12} />
                </div>
              )}
            </div>
          </div>
          
          {note.status === 'failed' && onRetry && (
            <div className="flex flex-col gap-2" onClick={e => e.stopPropagation()}>
              <button 
                onClick={() => onRetry(note)}
                className="p-2 bg-brown-600 text-white rounded-lg hover:bg-brown-700 transition-colors flex items-center justify-center gap-2 px-3"
                title={t('notes.retry')}
              >
                <Icon name="refresh" className="h-4 w-4" />
                <span className="text-xs font-bold">{t('notes.retry')}</span>
              </button>
              {onDelete && (
                <button 
                  onClick={() => onDelete(note.id)}
                className="p-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors flex items-center justify-center gap-2 px-3"
                title={t('notes.deleteDraft')}
              >
                <Icon name="trash" className="h-4 w-4" />
                <span className="text-xs font-bold">{t('notes.deleteDraft')}</span>
              </button>
              )}
            </div>
          )}
        </div>

        {/* Media Display - X-style grid for images/videos */}
        {mediaItems.length > 0 && (
          <div onClick={(e) => e.stopPropagation()}>
            <MediaGrid media={mediaItems} />
          </div>
        )}

        {/* Document attachments (PDFs, Word, Excel, etc.) */}
        {documentAttachments.length > 0 && (
          <div className="mt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
            {documentAttachments.map((doc, index) => (
              <a
                key={index}
                href={doc.url}
                download
                onClick={(e) => {
                  e.stopPropagation();
                  // Force download for documents
                  fetch(doc.url)
                    .then(response => response.blob())
                    .then(blob => {
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = doc.url.split('/').pop() || 'document';
                      document.body.appendChild(a);
                      a.click();
                      window.URL.revokeObjectURL(url);
                      document.body.removeChild(a);
                    })
                    .catch(err => {
                      console.error('Download failed:', err);
                      // Fallback: open in new tab
                      window.open(doc.url, '_blank');
                    });
                }}
                className="flex items-center p-3 glass-element rounded-xl hover:bg-brown-50 dark:hover:bg-brown-800 transition-colors group cursor-pointer"
              >
                <div className="w-10 h-10 rounded-lg bg-brown-100 dark:bg-brown-700 flex items-center justify-center mr-3 group-hover:scale-110 transition-transform">
                  <Icon name={getDocumentIcon(doc.url) as import('../ui/Icon').IconName} className="h-5 w-5 text-brown-600 dark:text-brown-300" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    {getDocumentName(doc.url)}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Click to download
                  </p>
                </div>
                <svg className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ color: 'var(--text-tertiary)' }}>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Action buttons - prevent click propagation */}
      <div className="x-footer mt-1 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <LikeButton
            noteId={note.id}
            initialLiked={!!note.isLiked}
            initialCount={Number(note.likes || 0)}
            onAfterToggle={(state) => {
              if (onLikeToggle) {
                onLikeToggle(note.id, state);
              }
            }}
          />
          <button onClick={onOpenDetail} className="x-action-btn">
            <span className="hover-bg" />
            <Icon name="message" className="action-icon h-5 w-5" />
            <span className="action-count">{typeof note.commentCount === 'number' ? note.commentCount : (Array.isArray(note.comments) ? note.comments.length : 0)}</span>
          </button>
          <button onClick={handleShare} className={`x-action-btn relative ${shareStatus !== 'idle' ? 'text-green-500' : ''}`} title="Share note">
            <span className="hover-bg" />
            {shareStatus === 'copied' ? (
              <>
                <Icon name="check" className="action-icon h-5 w-5 text-green-500" />
                <span className="action-count text-green-500">Copied!</span>
              </>
            ) : shareStatus === 'shared' ? (
              <>
                <Icon name="check" className="action-icon h-5 w-5 text-green-500" />
                <span className="action-count text-green-500">Shared!</span>
              </>
            ) : (
              <>
                <Icon name="share" className="action-icon h-5 w-5" />
                <span className="action-count">{Number(note.shares || 0)}</span>
              </>
            )}
          </button>
          <button
            className={`x-action-btn ${isBookmarked ? 'bookmarked' : ''}`}
            onClick={onBookmarkClick}
            aria-label="Bookmark"
          >
            <span className="hover-bg" />
            <Icon name={isBookmarked ? 'bookmark-filled' : 'bookmark'} className="action-icon h-5 w-5" />
          </button>
          {isOwner && onDelete ? (
            <button className="x-action-btn" onClick={() => onDelete(note.id)} aria-label="Delete">
              <span className="hover-bg" />
              <Icon name="trash" className="action-icon h-5 w-5" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-1" style={{ color: 'var(--text-tertiary)' }}>
          <Icon name="eye" className="h-4 w-4" />
          <span className="action-count">{Number(note.viewCount || 0)}</span>
        </div>
      </div>

      <UniversalShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        itemType="note"
        itemData={{
          id: note.id,
          title: `Note by ${note.userName}`,
          contentSnippet: note.content
        }}
      />
    </div>
  );
};

export default UnifiedNoteCard;


