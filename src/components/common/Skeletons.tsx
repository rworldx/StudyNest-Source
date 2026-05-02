import React from 'react';

// Base skeleton with shimmer animation
const shimmerClass = "animate-pulse bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-brown-800 dark:via-brown-700 dark:to-brown-800 bg-[length:200%_100%]";

export const TextSkeleton: React.FC<{ width?: string; className?: string }> = ({ width = 'w-full', className = '' }) => (
  <div className={`h-4 rounded ${shimmerClass} ${width} ${className}`} />
);

export const AvatarSkeleton: React.FC<{ size?: number | string; className?: string }> = ({ size = 48, className = '' }) => (
  <div
    className={`rounded-full ${shimmerClass} ${className}`}
    style={{ width: typeof size === 'number' ? `${size}px` : size, height: typeof size === 'number' ? `${size}px` : size }}
  />
);

export const NoteSkeleton: React.FC = () => (
  <div className="bg-white/80 dark:bg-brown-800/80 backdrop-blur-md rounded-xl p-4 border border-brown-200/40 dark:border-brown-700/40">
    <div className="flex items-center gap-3 mb-4">
      <AvatarSkeleton />
      <div className="flex-1 space-y-2">
        <TextSkeleton width="w-32" />
        <TextSkeleton width="w-20" className="h-3" />
      </div>
    </div>
    <div className="space-y-3">
      <TextSkeleton />
      <TextSkeleton width="w-5/6" />
      <TextSkeleton width="w-4/6" />
    </div>
    {/* Image placeholder */}
    <div className={`mt-4 h-48 rounded-lg ${shimmerClass}`} />
    {/* Action buttons */}
    <div className="flex items-center justify-between mt-4 pt-3 border-t border-brown-200/30 dark:border-brown-700/30">
      <div className="flex gap-4">
        <TextSkeleton width="w-12" className="h-5" />
        <TextSkeleton width="w-12" className="h-5" />
        <TextSkeleton width="w-12" className="h-5" />
      </div>
      <TextSkeleton width="w-8" className="h-5" />
    </div>
  </div>
);

export const PartnerCardSkeleton: React.FC = () => (
  <div className="bg-white/80 dark:bg-brown-800/80 backdrop-blur-md rounded-xl p-5 border border-brown-200/40 dark:border-brown-700/40">
    <div className="flex items-start gap-4">
      {/* Avatar */}
      <AvatarSkeleton size={64} />
      {/* Info */}
      <div className="flex-1 space-y-2">
        <div className="flex items-center justify-between">
          <TextSkeleton width="w-32" className="h-5" />
          {/* Match badge */}
          <div className={`w-16 h-6 rounded-full ${shimmerClass}`} />
        </div>
        <TextSkeleton width="w-24" className="h-3" />
        <TextSkeleton width="w-40" className="h-3" />
      </div>
    </div>
    {/* Tags */}
    <div className="flex flex-wrap gap-2 mt-4">
      <div className={`w-16 h-6 rounded-full ${shimmerClass}`} />
      <div className={`w-20 h-6 rounded-full ${shimmerClass}`} />
      <div className={`w-14 h-6 rounded-full ${shimmerClass}`} />
    </div>
    {/* Action buttons */}
    <div className="flex gap-3 mt-4">
      <div className={`flex-1 h-10 rounded-lg ${shimmerClass}`} />
      <div className={`w-10 h-10 rounded-lg ${shimmerClass}`} />
    </div>
  </div>
);

export const MessageSkeleton: React.FC = () => (
  <div className="flex items-center gap-3 p-3 rounded-lg">
    <AvatarSkeleton size={48} />
    <div className="flex-1 space-y-2">
      <div className="flex items-center justify-between">
        <TextSkeleton width="w-28" className="h-4" />
        <TextSkeleton width="w-12" className="h-3" />
      </div>
      <TextSkeleton width="w-3/4" className="h-3" />
    </div>
  </div>
);

export const ConversationListSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="space-y-2">
    {Array.from({ length: count }).map((_, i) => (
      <MessageSkeleton key={i} />
    ))}
  </div>
);

export const SessionCardSkeleton: React.FC = () => (
  <div className="bg-white/80 dark:bg-brown-800/80 backdrop-blur-md rounded-xl p-5 border border-brown-200/40 dark:border-brown-700/40">
    <div className="flex items-start justify-between mb-3">
      <div className="space-y-2 flex-1">
        <TextSkeleton width="w-3/4" className="h-5" />
        <TextSkeleton width="w-1/2" className="h-3" />
      </div>
      <div className={`w-20 h-6 rounded-full ${shimmerClass}`} />
    </div>
    <div className="flex items-center gap-4 mb-4">
      <div className="flex items-center gap-2">
        <div className={`w-4 h-4 rounded ${shimmerClass}`} />
        <TextSkeleton width="w-24" className="h-3" />
      </div>
      <div className="flex items-center gap-2">
        <div className={`w-4 h-4 rounded ${shimmerClass}`} />
        <TextSkeleton width="w-16" className="h-3" />
      </div>
    </div>
    {/* Participants */}
    <div className="flex items-center gap-2 mb-4">
      <div className="flex -space-x-2">
        <AvatarSkeleton size={28} className="border-2 border-white dark:border-brown-800" />
        <AvatarSkeleton size={28} className="border-2 border-white dark:border-brown-800" />
        <AvatarSkeleton size={28} className="border-2 border-white dark:border-brown-800" />
      </div>
      <TextSkeleton width="w-20" className="h-3" />
    </div>
    {/* Action button */}
    <div className={`w-full h-10 rounded-lg ${shimmerClass}`} />
  </div>
);

export const ProfileHeaderSkeleton: React.FC = () => (
  <div className="bg-white/80 dark:bg-brown-800/80 backdrop-blur-md rounded-xl p-6 border border-brown-200/40 dark:border-brown-700/40">
    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
      <AvatarSkeleton size={96} />
      <div className="flex-1 space-y-3 text-center sm:text-left">
        <TextSkeleton width="w-40" className="h-6 mx-auto sm:mx-0" />
        <TextSkeleton width="w-24" className="h-4 mx-auto sm:mx-0" />
        <TextSkeleton width="w-full max-w-md" className="h-3" />
        <TextSkeleton width="w-3/4 max-w-sm" className="h-3" />
      </div>
    </div>
    {/* Stats */}
    <div className="grid grid-cols-3 gap-4 mt-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="text-center space-y-2">
          <div className={`w-12 h-8 mx-auto rounded ${shimmerClass}`} />
          <TextSkeleton width="w-16" className="h-3 mx-auto" />
        </div>
      ))}
    </div>
  </div>
);

export const WelcomeBoxSkeleton: React.FC = () => (
  <div className="bg-white/80 dark:bg-brown-800/80 backdrop-blur-md rounded-xl p-6 border border-brown-200/40 dark:border-brown-700/40">
    <div className="flex items-center justify-between mb-4">
      <div className="space-y-2">
        <TextSkeleton width="w-64" className="h-7" />
        <TextSkeleton width="w-48" className="h-4" />
      </div>
      <div className={`w-20 h-10 rounded-lg ${shimmerClass}`} />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-brown-50/50 dark:bg-brown-900/50 rounded-xl p-4 text-center space-y-2">
          <div className={`w-8 h-8 mx-auto rounded ${shimmerClass}`} />
          <div className={`w-12 h-8 mx-auto rounded ${shimmerClass}`} />
          <TextSkeleton width="w-20" className="h-3 mx-auto" />
        </div>
      ))}
    </div>
  </div>
);

export const HomeFeedSkeleton: React.FC = () => (
  <div className="space-y-6">
    {Array.from({ length: 3 }).map((_, i) => (
      <NoteSkeleton key={i} />
    ))}
  </div>
);

export const FindPartnersSkeleton: React.FC = () => (
  <div className="space-y-6">
    {/* Header */}
    <div className="flex items-center justify-between">
      <TextSkeleton width="w-48" className="h-7" />
      <div className={`w-28 h-10 rounded-lg ${shimmerClass}`} />
    </div>
    {/* Search bar */}
    <div className={`w-full h-12 rounded-xl ${shimmerClass}`} />
    {/* Grid */}
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <PartnerCardSkeleton key={i} />
      ))}
    </div>
  </div>
);

// Grid-only skeleton for inside the results area (Instagram-style: shell stays visible)
export const PartnerGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <>
    {Array.from({ length: count }).map((_, i) => (
      <PartnerCardSkeleton key={`skel-${i}`} />
    ))}
  </>
);

export const SessionGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <>
    {Array.from({ length: count }).map((_, i) => (
      <SessionCardSkeleton key={`session-skel-${i}`} />
    ))}
  </>
);

export const MessagesSkeleton: React.FC = () => (
  <div className="flex h-[calc(100vh-200px)] gap-4">
    {/* Conversation list */}
    <div className="w-80 bg-white/80 dark:bg-brown-800/80 rounded-xl p-4 border border-brown-200/40 dark:border-brown-700/40">
      <TextSkeleton width="w-32" className="h-6 mb-4" />
      <div className={`w-full h-10 rounded-lg mb-4 ${shimmerClass}`} />
      <ConversationListSkeleton count={8} />
    </div>
    {/* Chat area */}
    <div className="flex-1 bg-white/80 dark:bg-brown-800/80 rounded-xl p-4 border border-brown-200/40 dark:border-brown-700/40 flex flex-col">
      <div className="flex items-center gap-3 pb-4 border-b border-brown-200/30 dark:border-brown-700/30">
        <AvatarSkeleton size={40} />
        <div className="space-y-1">
          <TextSkeleton width="w-32" className="h-5" />
          <TextSkeleton width="w-20" className="h-3" />
        </div>
      </div>
      <div className="flex-1" />
      <div className={`w-full h-12 rounded-xl ${shimmerClass}`} />
    </div>
  </div>
);

export const NotificationItemSkeleton: React.FC = () => (
  <div className="flex items-start gap-3 p-4 rounded-xl bg-white/80 dark:bg-brown-800/80 border border-brown-200/40 dark:border-brown-700/40">
    <AvatarSkeleton size={40} />
    <div className="flex-1 space-y-2">
      <div className="flex items-center justify-between">
        <TextSkeleton width="w-32" className="h-4" />
        <TextSkeleton width="w-16" className="h-3" />
      </div>
      <TextSkeleton width="w-full" className="h-3" />
      <TextSkeleton width="w-2/3" className="h-3" />
    </div>
  </div>
);

export const NotificationsSkeleton: React.FC = () => (
  <div className="space-y-4">
    {/* Header */}
    <div className="flex items-center justify-between mb-6">
      <TextSkeleton width="w-40" className="h-7" />
      <div className={`w-28 h-9 rounded-lg ${shimmerClass}`} />
    </div>
    {/* Filter tabs */}
    <div className="flex gap-2 mb-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className={`w-20 h-8 rounded-lg ${shimmerClass}`} />
      ))}
    </div>
    {/* Notifications list */}
    <div className="space-y-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <NotificationItemSkeleton key={i} />
      ))}
    </div>
  </div>
);

export const ActivitySkeleton: React.FC = () => (
  <div className="space-y-6">
    {/* Header */}
    <div className="flex items-center gap-3 mb-4">
      <div className={`w-10 h-10 rounded-full ${shimmerClass}`} />
      <TextSkeleton width="w-32" className="h-7" />
    </div>
    {/* Tabs */}
    <div className="flex gap-3 mb-6">
      <div className={`w-28 h-10 rounded-xl ${shimmerClass}`} />
      <div className={`w-32 h-10 rounded-xl ${shimmerClass}`} />
    </div>
    {/* Activity items */}
    <div className="bg-white/80 dark:bg-brown-800/80 rounded-2xl p-4 space-y-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <NoteSkeleton key={i} />
      ))}
    </div>
  </div>
);

export const BookmarksSkeleton: React.FC = () => (
  <div className="space-y-6">
    {/* Header */}
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-full ${shimmerClass}`} />
        <TextSkeleton width="w-32" className="h-7" />
      </div>
      <div className={`w-24 h-9 rounded-lg ${shimmerClass}`} />
    </div>
    {/* Bookmarked notes */}
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <NoteSkeleton key={i} />
      ))}
    </div>
  </div>
);

export const PageSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div className="min-h-screen bg-brown-50 dark:bg-brown-900">
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <NoteSkeleton key={i} />
      ))}
    </div>
  </div>
);

export default NoteSkeleton;
