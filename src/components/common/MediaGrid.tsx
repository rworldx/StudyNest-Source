import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../ui/Icon';

export interface MediaItem {
  src: string;
  type: 'image' | 'video';
}

interface MediaGridProps {
  media: MediaItem[];
}

const MediaGrid: React.FC<MediaGridProps> = ({ media }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (!media || media.length === 0) return null;

  // Render media item with proper styling
  const renderMediaItem = (item: MediaItem, index: number, className: string = '') => (
    <div
      key={index}
      className={`relative overflow-hidden rounded-lg cursor-pointer group ring-1 ring-black/10 dark:ring-white/10 ${className}`}
      onClick={() => setOpenIndex(index)}
    >
      {item.type === 'image' ? (
        <img
          src={item.src}
          alt={`Media ${index + 1}`}
          className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
          loading="lazy"
        />
      ) : (
        <video
          src={item.src}
          className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
          muted
          playsInline
        />
      )}
      {/* Play icon overlay for videos */}
      {item.type === 'video' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/20">
          <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center">
            <Icon name="video" className="h-8 w-8 text-brown-800" />
          </div>
        </div>
      )}
      {/* Media counter for multiple items */}
      {media.length > 1 && (
        <div className="absolute top-2 right-2 px-2 py-1 bg-black/60 text-white text-xs rounded-full font-medium">
          {index + 1}/{media.length}
        </div>
      )}
    </div>
  );

  // X-style grid layouts based on number of media items
  return (
    <>
      {/* Preview Grid */}
      <div className="mt-3">
        {/* 1 Media: Full width */}
        {media.length === 1 && (
          <div className="w-full" style={{ maxHeight: '500px' }}>
            {renderMediaItem(media[0], 0, 'h-full max-h-[500px]')}
          </div>
        )}

        {/* 2 Media: Side by side, 50% each */}
        {media.length === 2 && (
          <div className="grid grid-cols-2 gap-1">
            {renderMediaItem(media[0], 0, 'h-64')}
            {renderMediaItem(media[1], 1, 'h-64')}
          </div>
        )}

        {/* 3 Media: First large (2 rows), other two stacked */}
        {media.length === 3 && (
          <div className="grid grid-cols-2 gap-1" style={{ height: '400px' }}>
            {/* First media spans 2 rows (left side) */}
            {renderMediaItem(media[0], 0, 'row-span-2 h-full')}
            {/* Second and third stacked on the right */}
            <div className="flex flex-col gap-1 h-full">
              {renderMediaItem(media[1], 1, 'h-[calc(50%-2px)]')}
              {renderMediaItem(media[2], 2, 'h-[calc(50%-2px)]')}
            </div>
          </div>
        )}

        {/* 4 Media: 2x2 grid */}
        {media.length === 4 && (
          <div className="grid grid-cols-2 gap-1">
            {renderMediaItem(media[0], 0, 'h-48')}
            {renderMediaItem(media[1], 1, 'h-48')}
            {renderMediaItem(media[2], 2, 'h-48')}
            {renderMediaItem(media[3], 3, 'h-48')}
          </div>
        )}
      </div>

      {/* Full View Modal */}
      {openIndex !== null &&
        createPortal(
          <MediaModal
            media={media}
            initialIndex={openIndex}
            onClose={() => setOpenIndex(null)}
          />,
          document.body
        )}
    </>
  );
};

interface MediaModalProps {
  media: MediaItem[];
  initialIndex: number;
  onClose: () => void;
}

const MediaModal: React.FC<MediaModalProps> = ({ media, initialIndex, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const currentMedia = media[currentIndex];

  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % media.length);
  };

  const goToPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + media.length) % media.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowRight') goToNext();
    if (e.key === 'ArrowLeft') goToPrev();
  };

  return (
    <div
      className="fixed inset-0 bg-black/95 flex items-center justify-center z-[100]"
      onClick={onClose}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
        aria-label="Close"
      >
        <Icon name="x" className="h-6 w-6" />
      </button>

      {/* Navigation buttons (if multiple items) */}
      {media.length > 1 && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation();
              goToPrev();
            }}
            className="absolute left-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
            aria-label="Previous"
          >
            <Icon name="chevron-left" className="h-6 w-6" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              goToNext();
            }}
            className="absolute right-4 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors z-10"
            aria-label="Next"
          >
            <Icon name="chevron-right" className="h-6 w-6" />
          </button>
        </>
      )}

      {/* Counter */}
      {media.length > 1 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-3 py-1 bg-black/60 text-white text-sm rounded-full z-10">
          {currentIndex + 1} / {media.length}
        </div>
      )}

      {/* Media content */}
      <div
        className="max-h-[90vh] max-w-[90vw] flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {currentMedia.type === 'image' ? (
          <img
            src={currentMedia.src}
            alt={`Media ${currentIndex + 1}`}
            className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg ring-1 ring-white/10"
          />
        ) : (
          <video
            src={currentMedia.src}
            className="max-h-[90vh] max-w-[90vw] rounded-lg ring-1 ring-white/10"
            controls
            autoPlay
            playsInline
          />
        )}
      </div>
    </div>
  );
};

export default MediaGrid;

