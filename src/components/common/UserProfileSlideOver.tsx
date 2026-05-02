import React from 'react';
import { SlideOverPage } from './SlideOverPage';
import UserProfile from '../pages/UserProfile';

interface UserProfileSlideOverProps {
  isOpen: boolean;
  userId: string | null;
  username?: string | null;
  onClose: () => void;
}

/**
 * UserProfileSlideOver - Wraps the ORIGINAL UserProfile component in a slide-over
 * No duplication, just uses the real component with EXACT original styling!
 */
export const UserProfileSlideOver: React.FC<UserProfileSlideOverProps> = ({
  isOpen,
  userId,
  username,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <SlideOverPage isOpen={isOpen} onClose={onClose} showBackButton={false} className="p-0">
      <UserProfile userId={userId} username={username} />
    </SlideOverPage>
  );
};

export default UserProfileSlideOver;

