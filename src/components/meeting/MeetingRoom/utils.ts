// src/components/meeting/MeetingRoom/utils.ts
import React from 'react';
import { FaImage, FaVideo, FaFileAlt } from 'react-icons/fa';

// detect Safari browser
export const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

// Client-side access cache
export const accessCache = new Map<string, { allowed: boolean; reason?: string; timestamp: number }>();
export const CACHE_DURATION = 10000; // 10 seconds

export const getFileIcon = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) return React.createElement(FaImage, { className: "h-4 w-4" });
  if (['mp4', 'webm', 'mov', 'avi'].includes(ext || '')) return React.createElement(FaVideo, { className: "h-4 w-4" });
  return React.createElement(FaFileAlt, { className: "h-4 w-4" });
};

export const formatTime = (date: Date | string) => {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  if (!dateObj || isNaN(dateObj.getTime())) {
    return 'Invalid time';
  }
  return dateObj.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};

export const getConnectionQualityClass = (quality: string) => {
  switch (quality) {
    case 'excellent': return 'good';
    case 'good': return 'good';
    case 'fair': return 'medium';
    case 'poor': return 'poor';
    default: return 'good';
  }
};

