import React from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../ui/Icon';

/**
 * BackButton - Simple back button for slide-over pages
 * 
 * Since the entire app now uses slide-overs, this button
 * simply triggers the browser back button, which will
 * close the slide-over via the SlideOverPage's popstate handler.
 */
const BackButton: React.FC<{ className?: string; label?: string; onClick?: () => void }> = ({
  className = 'glass-button',
  label,
  onClick
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }
    // Navigate back in React Router's history stack to avoid 
    // double-click issues common with native window.history.back()
    navigate(-1);
  };

  return (
    <button onClick={handleBack} className={className} aria-label={label || 'Back'}>
      <Icon name="chevron-left" className="h-5 w-5" />
      {label ? <span className="ml-2">{label}</span> : null}
    </button>
  );
};

export default BackButton;


