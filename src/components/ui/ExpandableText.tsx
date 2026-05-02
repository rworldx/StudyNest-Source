import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';

interface ExpandableTextProps {
  text?: string;
  children?: React.ReactNode;
  clampLines?: number;
  className?: string;
}

const ExpandableText: React.FC<ExpandableTextProps> = ({ 
  text, 
  children,
  clampLines = 12, 
  className = "" 
}) => {
  const { t } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);
  const content = children ?? text ?? '';

  useEffect(() => {
    const checkOverflow = () => {
      const el = textRef.current;
      if (el) {
        // If not expanded, check if scrollHeight > clientHeight
        // We use a small buffer for precision
        setHasOverflow(el.scrollHeight > el.clientHeight + 2);
      }
    };

    // Check on mount and whenever content/clampLines/isExpanded changes
    checkOverflow();
    
    // Also check on window resize
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [content, clampLines, isExpanded]);

  return (
    <div className={`expandable-text-container ${className}`}>
      <div 
        ref={textRef}
        className={`readable-text whitespace-pre-wrap break-words transition-all duration-500 relative ${!isExpanded ? 'overflow-hidden' : ''}`}
        style={{
          maxHeight: isExpanded ? '4000px' : `${clampLines * 1.5}em`,
        }}
      >
        {content}
        
        {!isExpanded && hasOverflow && (
          <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-white dark:from-brown-900 to-transparent pointer-events-none" />
        )}
      </div>
      
      {hasOverflow && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          className="mt-1 text-sm font-semibold text-brown-600 dark:text-brown-400 hover:underline focus:outline-none flex items-center gap-1"
        >
          {isExpanded ? (
            <>
              {t('ui.showLess') || 'Show less'}
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            </>
          ) : (
            <>
              {t('ui.showMore') || 'Show more'}
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </>
          )}
        </button>
      )}
    </div>
  );
};

export default ExpandableText;
