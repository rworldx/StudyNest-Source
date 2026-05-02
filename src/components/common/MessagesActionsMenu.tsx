import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';


export interface MessagesActionsMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onArchiveAll: () => void;
  onSortChange: (sortBy: 'recent' | 'unread' | 'pinned') => void;
  onFilterChange: (category: 'all' | 'general' | 'study' | 'personal' | 'work') => void;
  onFocusModeToggle: (enabled: boolean) => void;
  onOpenBlockedContacts: () => void;
  currentSort: 'recent' | 'unread' | 'pinned';
  currentFilter: 'all' | 'general' | 'study' | 'personal' | 'work';
  focusModeEnabled: boolean;
  anchorRef?: React.RefObject<HTMLElement>;
}

const MessagesActionsMenu: React.FC<MessagesActionsMenuProps> = ({
  isOpen,
  onClose,
  onMarkAllRead,
  onArchiveAll,
  onSortChange,
  onFilterChange,
  onFocusModeToggle,
  onOpenBlockedContacts,
  currentSort,
  currentFilter,
  focusModeEnabled,
}) => {
  const { t } = useLanguage();
  const menuRef = useRef<HTMLDivElement>(null);
  const [showSortSubmenu, setShowSortSubmenu] = useState(false);
  const [showFilterSubmenu, setShowFilterSubmenu] = useState(false);
  const [isLoading, setIsLoading] = useState<string | null>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const handleMarkAllRead = async () => {
    setIsLoading('markRead');
    try {
      await onMarkAllRead();
    } finally {
      setIsLoading(null);
      onClose();
    }
  };

  const handleArchiveAll = async () => {
    setIsLoading('archive');
    try {
      await onArchiveAll();
    } finally {
      setIsLoading(null);
      onClose();
    }
  };

  const handleFocusModeToggle = async () => {
    setIsLoading('focusMode');
    try {
      await onFocusModeToggle(!focusModeEnabled);
    } finally {
      setIsLoading(null);
    }
  };

  const sortOptions = [
    { value: 'recent' as const, label: t('messages.sortRecent') || 'Recent', icon: 'clock' },
    { value: 'unread' as const, label: t('messages.sortUnread') || 'Unread', icon: 'bell' },
    { value: 'pinned' as const, label: t('messages.sortPinned') || 'Pinned', icon: 'star' },
  ];

  const filterOptions = [
    { value: 'all' as const, label: t('messages.filterAll') || 'All Chats', icon: 'chat' },
    { value: 'study' as const, label: t('messages.filterStudy') || 'Study', icon: 'book-open' },
    { value: 'personal' as const, label: t('messages.filterPersonal') || 'Personal', icon: 'user' },
    { value: 'work' as const, label: t('messages.filterWork') || 'Work', icon: 'bolt' },
    { value: 'general' as const, label: t('messages.filterGeneral') || 'General', icon: 'globe' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -10 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          style={{ transformOrigin: 'top right' }}
          className="messages-actions-menu absolute right-0 top-full mt-2 w-64 z-50"
        >
          {/* Glass container */}
          <div className="rounded-2xl overflow-hidden overflow-y-auto max-h-[70vh] border border-white/20 dark:border-white/10 bg-white/80 dark:bg-brown-900/80 backdrop-blur-xl shadow-2xl">
            {/* Management Section */}
            <div className="py-2">
              <MenuItem
                icon="check"
                label={t('messages.markAllRead') || 'Mark All as Read'}
                onClick={handleMarkAllRead}
                loading={isLoading === 'markRead'}
              />
              <MenuItem
                icon="archive"
                label={t('messages.archiveAll') || 'Archive All Chats'}
                onClick={handleArchiveAll}
                loading={isLoading === 'archive'}
                subtitle={t('messages.archiveInactive') || 'Moves inactive chats'}
              />
            </div>

            <MenuDivider />

            {/* Organization Section */}
            <div className="py-2">
              {/* Sort By Submenu */}
              <div className="relative">
                <MenuItem
                  icon="bars"
                  label={t('messages.sortBy') || 'Sort By'}
                  onClick={() => setShowSortSubmenu(!showSortSubmenu)}
                  hasSubmenu
                  isSubmenuOpen={showSortSubmenu}
                  subtitle={sortOptions.find(o => o.value === currentSort)?.label}
                />
                <AnimatePresence>
                  {showSortSubmenu && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="submenu-panel absolute left-full top-0 ml-1 w-48"
                    >
                      <div className="rounded-xl overflow-hidden border border-white/20 dark:border-white/10 bg-white/90 dark:bg-brown-900/90 backdrop-blur-xl shadow-xl py-1">
                        {sortOptions.map((option) => (
                          <SubMenuItem
                            key={option.value}
                            icon={option.icon}
                            label={option.label}
                            isSelected={currentSort === option.value}
                            onClick={() => {
                              onSortChange(option.value);
                              setShowSortSubmenu(false);
                            }}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Filter Submenu */}
              <div className="relative">
                <MenuItem
                  icon="filter"
                  label={t('messages.filterCategory') || 'Filter by Category'}
                  onClick={() => setShowFilterSubmenu(!showFilterSubmenu)}
                  hasSubmenu
                  isSubmenuOpen={showFilterSubmenu}
                  subtitle={filterOptions.find(o => o.value === currentFilter)?.label}
                />
                <AnimatePresence>
                  {showFilterSubmenu && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="submenu-panel absolute left-full top-0 ml-1 w-48"
                    >
                      <div className="rounded-xl overflow-hidden border border-white/20 dark:border-white/10 bg-white/90 dark:bg-brown-900/90 backdrop-blur-xl shadow-xl py-1">
                        {filterOptions.map((option) => (
                          <SubMenuItem
                            key={option.value}
                            icon={option.icon}
                            label={option.label}
                            isSelected={currentFilter === option.value}
                            onClick={() => {
                              onFilterChange(option.value);
                              setShowFilterSubmenu(false);
                            }}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <MenuDivider />

            {/* Privacy Section */}
            <div className="py-2">
              <MenuItem
                icon="bell"
                label={t('messages.focusMode') || 'Focus Mode'}
                onClick={handleFocusModeToggle}
                loading={isLoading === 'focusMode'}
                hasToggle
                toggleValue={focusModeEnabled}
                subtitle={focusModeEnabled 
                  ? (t('messages.focusModeOn') || 'Notifications muted')
                  : (t('messages.focusModeOff') || 'Tap to mute all')
                }
              />
              <MenuItem
                icon="lock"
                label={t('messages.blockedContacts') || 'Blocked Contacts'}
                onClick={() => {
                  onOpenBlockedContacts();
                  onClose();
                }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Menu Item Component
interface MenuItemProps {
  icon: string;
  label: string;
  onClick: () => void;
  subtitle?: string;
  loading?: boolean;
  hasSubmenu?: boolean;
  isSubmenuOpen?: boolean;
  hasToggle?: boolean;
  toggleValue?: boolean;
}

const MenuItem: React.FC<MenuItemProps> = ({
  icon,
  label,
  onClick,
  subtitle,
  loading,
  hasSubmenu,
  isSubmenuOpen,
  hasToggle,
  toggleValue,
}) => (
  <button
    onClick={onClick}
    disabled={loading}
    className="menu-item w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-white/20 dark:hover:bg-white/10 transition-all duration-200 disabled:opacity-50"
  >
    <div className="menu-item-icon w-8 h-8 rounded-lg bg-white/10 dark:bg-white/5 flex items-center justify-center">
      {loading ? (
        <div className="w-4 h-4 border-2 border-brown-500/30 border-t-brown-500 rounded-full animate-spin" />
      ) : (
        <Icon name={icon as import('../ui/Icon').IconName} className="h-4 w-4 text-brown-600 dark:text-white/70" />
      )}
    </div>
    <div className="flex-1 min-w-0">
      <span className="text-sm font-medium text-brown-900 dark:text-white block truncate">
        {label}
      </span>
      {subtitle && (
        <span className="text-xs text-brown-500 dark:text-white/50 block truncate">
          {subtitle}
        </span>
      )}
    </div>
    {hasSubmenu && (
      <Icon 
        name="chevron-right" 
        className={`h-4 w-4 text-brown-400 dark:text-white/40 transition-transform ${isSubmenuOpen ? 'rotate-90' : ''}`} 
      />
    )}
    {hasToggle && (
      <div className={`w-10 h-6 rounded-full transition-colors duration-200 flex items-center px-1 ${
        toggleValue 
          ? 'bg-green-500' 
          : 'bg-brown-300 dark:bg-white/20'
      }`}>
        <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          toggleValue ? 'translate-x-4' : 'translate-x-0'
        }`} />
      </div>
    )}
  </button>
);

// Submenu Item Component
interface SubMenuItemProps {
  icon: string;
  label: string;
  onClick: () => void;
  isSelected?: boolean;
}

const SubMenuItem: React.FC<SubMenuItemProps> = ({ icon, label, onClick, isSelected }) => (
  <button
    onClick={onClick}
    className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-all duration-200 ${
      isSelected 
        ? 'bg-brown-100 dark:bg-white/15 text-brown-900 dark:text-white' 
        : 'hover:bg-white/20 dark:hover:bg-white/10 text-brown-700 dark:text-white/80'
    }`}
  >
    <Icon name={icon as import('../ui/Icon').IconName} className="h-4 w-4" />
    <span className="text-sm">{label}</span>
    {isSelected && (
      <Icon name="check" className="h-4 w-4 ml-auto text-green-500" />
    )}
  </button>
);

// Menu Divider Component
const MenuDivider: React.FC = () => (
  <div className="h-px bg-brown-200/50 dark:bg-white/10 mx-3" />
);

export default MessagesActionsMenu;
