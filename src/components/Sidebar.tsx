import React from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../contexts/AuthContext.context';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext.context';
import Icon from './ui/Icon';
import { useSocketConnected } from '../hooks/useSocketConnected';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (page: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onNavigate }) => {
  const { user, logout } = useAuth();
  const { isDark } = useTheme();
  const isSocketConnected = useSocketConnected();
  const navigate = useNavigate();
  const { t } = useLanguage();


  const menuItems: { icon: import('./ui/Icon').IconName; label: string; action: () => void }[] = [
    { icon: 'user', label: t('nav.profile'), action: () => onNavigate('profile') },
    { icon: 'bell', label: t('nav.notifications'), action: () => onNavigate('notifications') },
    { icon: 'chart', label: t('nav.activity'), action: () => onNavigate('activity') },
    { icon: 'bookmark', label: t('nav.bookmarks') || 'Bookmarks', action: () => onNavigate('bookmarks') },
    { icon: 'cog', label: t('nav.settings'), action: () => onNavigate('settings') },
    { icon: 'sparkles', label: t('nav.aiAssistant'), action: () => onNavigate('ai-assistant') },
  ];

  const handleLogout = () => {
    logout();
    onClose();
    // Navigate to login page after logout without full reload
    navigate('/login', { replace: true });
  };

  return (
    <div className={`fixed inset-0 z-40 transition-all duration-300 ease-out ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      {/* Backdrop with blur */}
      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ease-out ${isOpen ? 'opacity-100' : 'opacity-0'
          }`}
        onClick={onClose}
      />

      {/* Glass Sidebar */}
      <div className={`glass-sidebar fixed left-0 top-0 h-full w-80 max-w-[85vw] z-50 transform transition-transform duration-300 ease-out ${isOpen
        ? 'translate-x-0'
        : '-translate-x-full'
        }`}>
        <div className="p-6 h-full overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-2">
              <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="StudyNest Logo" className="h-8 w-8 object-contain" />
              <span className="text-xl font-bold text-brown-900 dark:text-white">StudyNest</span>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-brown-500 dark:text-white/60 hover:text-brown-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-all duration-200"
            >
              <Icon name="chevron-right" className="h-6 w-6" />
            </button>
          </div>

          {/* User Info Card */}
          <div
            className="glass-card p-4 mb-6 cursor-pointer hover:scale-[1.02] transition-all duration-200 active:scale-95"
            onClick={() => {
              onNavigate('profile');
              onClose();
            }}
          >
            <div className="flex items-center space-x-3">
              <div className="relative">
                <div className="w-12 h-12 bg-gradient-brown rounded-full flex items-center justify-center text-white font-semibold overflow-hidden ring-2 ring-white/20">
                  {user?.avatar ? (
                    <img src={user.avatar} onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/default-avatar.png"; }} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    (user?.name?.charAt(0) || user?.nickname?.charAt(0) || user?.username?.charAt(0) || 'S')
                  )}
                </div>
                {(user?.preferences?.privacy as { showOnlineStatus?: boolean })?.showOnlineStatus !== false && isSocketConnected && (
                  <span className="absolute bottom-0 right-0 translate-x-1/4 translate-y-1/4 w-3 h-3 rounded-full bg-green-500 ring-2 ring-[var(--bg-primary,white)]" />
                )}
              </div>
              <div>
                <h3 className="font-semibold text-brown-900 dark:text-white">{user?.nickname}</h3>
                <p className="text-sm text-brown-600 dark:text-white/60">@{user?.username}</p>
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="space-y-1 mb-8">
            {menuItems.map((item, index) => (
              <button
                key={index}
                onClick={item.action}
                className="sidebar-item w-full flex items-center space-x-3 text-brown-700 dark:text-white/80 hover:text-brown-900 dark:hover:text-white active:scale-95 transition-all duration-200"
              >
                <Icon name={item.icon} className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 p-3 rounded-xl text-red-500 dark:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all duration-200"
          >
            <Icon name="user-minus" className="h-5 w-5" />
            <span>{t('auth.logout')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;