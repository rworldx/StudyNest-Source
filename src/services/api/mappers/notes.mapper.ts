import type { Note } from '../../../types';
import type { BackendUser, BackendNote } from '../types/backend';

export function transformNote(n: BackendNote): Note {
  // Map attachments to mediaUrls/mediaTypes arrays
  const attachments = Array.isArray(n.attachments) ? n.attachments : [];
  const mediaUrls: string[] = [];
  const mediaTypes: string[] = [];

  for (const att of attachments) {
    if (att.url) {
      mediaUrls.push(att.url);
      if (att.type === 'image') {
        mediaTypes.push('photo');
      } else if (att.type === 'video') {
        mediaTypes.push('video');
      } else if (att.type === 'document' || att.type === 'other' || att.type === 'audio') {
        mediaTypes.push('document');
      } else {
        mediaTypes.push(att.type || 'other');
      }
    }
  }

  const mapped: Note = {
    id: n._id || n.id || '',
    userId: typeof n.author === 'object' && n.author !== null ? ((n.author as BackendUser)._id || (n.author as BackendUser).id || '') : (n.author || n.userId || ''),
    userName: typeof n.author === 'object' && n.author !== null ? ((n.author as BackendUser).nickname || (n.author as BackendUser).username || (n.author as BackendUser).name || 'User') : ((n as unknown as Record<string, unknown>).userName as string || 'User'),
    userAvatar: typeof n.author === 'object' && n.author !== null ? ((n.author as BackendUser).profileImage || (n.author as BackendUser).avatar || '') : ((n as unknown as Record<string, unknown>).userAvatar as string || ''),
    content: n.content || '',
    mediaUrl: mediaUrls[0] || n.attachments?.[0]?.url || n.mediaUrl,
    mediaType: (mediaTypes[0] || ((n.attachments?.[0]?.type || n.mediaType) === 'image' ? 'photo' : (n.attachments?.[0]?.type || n.mediaType))) as 'photo' | 'video' | 'document' | undefined,
    mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
    mediaTypes: mediaTypes.length > 0 ? mediaTypes : undefined,
    timestamp: new Date(n.publishedAt || n.createdAt || Date.now()),
    isViewed: false,
    visibility: (n.visibility === 'private' ? 'specific' : (n.visibility as Note['visibility'])) || 'public',
    specificUsers: [],
  };
  // Attach raw like info for UI to compute counts and isLiked
  ((mapped as unknown) as Record<string, unknown>)._likes = Array.isArray(n.likes) ? n.likes : [];
  mapped.likeCount = typeof n.likeCount === 'number' ? n.likeCount : (Array.isArray(n.likes) ? n.likes.length : 0);
  mapped.likedByMe = typeof n.likedByMe === 'boolean' ? n.likedByMe : undefined;
  return mapped;
}

/** Map attachment type strings between frontend and backend */
const typeMap: Record<string, 'image' | 'video' | 'document' | 'other'> = {
  photo: 'image',
  image: 'image',
  video: 'video',
  document: 'document',
};

/** Map backend attachments response to frontend mediaUrls/mediaTypes */
export function mapAttachmentsToMedia(attachments: Array<{ url?: string; type?: string }> | undefined): { mediaUrls: string[]; mediaTypes: string[] } {
  const mediaUrls: string[] = [];
  const mediaTypes: string[] = [];
  if (!Array.isArray(attachments)) return { mediaUrls, mediaTypes };
  for (const att of attachments) {
    if (att.url) {
      mediaUrls.push(att.url);
      if (att.type === 'image') mediaTypes.push('photo');
      else if (att.type === 'video') mediaTypes.push('video');
      else if (att.type === 'document' || att.type === 'other' || att.type === 'audio') mediaTypes.push('document');
      else mediaTypes.push(att.type || 'other');
    }
  }
  return { mediaUrls, mediaTypes };
}

/** Build backend attachments payload from frontend note data */
export function buildAttachmentsPayload(noteData: {
  mediaUrl?: string;
  mediaType?: string;
  mediaUrls?: (string | undefined)[];
  mediaTypes?: (string | undefined)[];
}): Array<{ name: string; url: string; type: 'image' | 'document' | 'video' | 'audio' | 'other'; size: number; uploadedAt?: string }> {
  const attachments: Array<{ name: string; url: string; type: 'image' | 'document' | 'video' | 'audio' | 'other'; size: number; uploadedAt?: string }> = [];

  if (noteData.mediaUrls && Array.isArray(noteData.mediaUrls)) {
    const urls = noteData.mediaUrls;
    const types = noteData.mediaTypes || [];
    for (let i = 0; i < Math.min(urls.length, 4); i++) {
      if (urls[i]) {
        const attType = typeMap[String(types[i] || '').toLowerCase()] || 'other';
        attachments.push({
          name: `Media ${i + 1}`,
          url: urls[i] || '',
          type: attType,
          size: 0,
          uploadedAt: new Date().toISOString()
        });
      }
    }
  } else if (noteData.mediaUrl) {
    const attType = typeMap[String(noteData.mediaType || '').toLowerCase()] || 'other';
    attachments.push({
      name: 'Attachment',
      url: String(noteData.mediaUrl),
      type: attType,
      size: 0,
      uploadedAt: new Date().toISOString()
    });
  }

  return attachments;
}
