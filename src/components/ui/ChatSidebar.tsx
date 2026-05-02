import React, { useState } from 'react';
import Icon from './Icon';
import { useChatHistory } from '../../contexts/ChatHistoryContext';
import { useLanguage } from '../../contexts/LanguageContext';

interface ChatSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  embedded?: boolean; // If true, render without overlay/positioning
}

const ChatSidebar: React.FC<ChatSidebarProps> = ({ isOpen, onClose, embedded = false }) => {
  const { t } = useLanguage();
  const {
    conversations,
    activeConversationId,
    createNewConversation,
    switchToConversation,
    deleteConversation,
    updateConversationTitle
  } = useChatHistory();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const handleNewChat = () => {
    createNewConversation();
    onClose(); // Close sidebar on mobile after creating
  };

  const handleSwitchChat = (id: string) => {
    switchToConversation(id);
    onClose(); // Close sidebar on mobile after switching
  };

  const handleDeleteChat = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (conversations.length <= 1) {
      // Don't delete the last conversation
      return;
    }
    deleteConversation(id);
  };

  const handleEditTitle = (e: React.MouseEvent, id: string, currentTitle: string) => {
    e.stopPropagation();
    setEditingId(id);
    setEditingTitle(currentTitle);
  };

  const handleSaveTitle = () => {
    if (editingId && editingTitle.trim()) {
      updateConversationTitle(editingId, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    if (!dateObj || isNaN(dateObj.getTime())) {
      return t('chat.unknownTime');
    }
    
    const now = new Date();
    const diffMs = now.getTime() - dateObj.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return t('chat.now');
    if (diffHours < 24) return `${diffHours}${t('chat.hoursAgo')}`;
    if (diffDays === 1) return t('chat.yesterday');
    if (diffDays < 7) return `${diffDays}${t('chat.daysAgo')}`;
    return dateObj.toLocaleDateString();
  };

  const sortedConversations = [...conversations].sort((a, b) => 
    b.updatedAt.getTime() - a.updatedAt.getTime()
  );

  // Embedded mode renders just the content without overlay/positioning
  const sidebarContent = (
    <>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/10 dark:border-white/5">
        <h2 className="text-base font-semibold text-brown-900 dark:text-white">
          {t('chat.chatHistory')}
        </h2>
        {!embedded && (
          <button
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-brown-600 dark:text-white/60"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* New Chat Button */}
      <div className="p-3">
        <button
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brown-600 hover:bg-brown-700 text-white rounded-xl text-sm transition-colors"
        >
          <Icon name="plus" className="h-4 w-4" />
          {t('chat.newChat')}
        </button>
      </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <div className="space-y-2">
            {sortedConversations.map((conversation) => (
              <div
                key={conversation.id}
                onClick={() => handleSwitchChat(conversation.id)}
                className={`
                  group relative p-3 rounded-xl cursor-pointer transition-all duration-200
                  ${conversation.id === activeConversationId 
                    ? 'bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10' 
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }
                `}
              >
                {editingId === conversation.id ? (
                  <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTitle();
                        if (e.key === 'Escape') handleCancelEdit();
                      }}
                      className="w-full px-2 py-1 text-sm bg-white dark:bg-brown-700 border border-brown-300 dark:border-brown-600 rounded text-brown-900 dark:text-white focus:ring-2 focus:ring-brown-500"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveTitle}
                        className="px-2 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded"
                      >
                        {t('chat.save')}
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="px-2 py-1 bg-gray-600 hover:bg-gray-700 text-white text-xs rounded"
                      >
                        {t('chat.cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-brown-900 dark:text-white truncate">
                          {conversation.title}
                        </h3>
                        <p className="text-xs text-brown-500 dark:text-brown-400 mt-1">
                          {formatDate(conversation.updatedAt)}
                        </p>
                        <p className="text-xs text-brown-600 dark:text-brown-300 mt-1 truncate">
                          {conversation.messages.length} {conversation.messages.length === 1 ? t('chat.message') : t('chat.messagesCount')}
                        </p>
                      </div>
                      
                      {/* Actions */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => handleEditTitle(e, conversation.id, conversation.title)}
                          className="p-1 rounded hover:bg-brown-200 dark:hover:bg-brown-700 text-brown-500 dark:text-brown-400"
                          title={t('chat.editTitle')}
                        >
                          <Icon name="pencil" className="h-3 w-3" />
                        </button>
                        {conversations.length > 1 && (
                          <button
                            onClick={(e) => handleDeleteChat(e, conversation.id)}
                            className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900 text-red-500 dark:text-red-400"
                            title={t('chat.deleteChat')}
                          >
                            <Icon name="trash" className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Active indicator */}
                    {conversation.id === activeConversationId && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-brown-600 rounded-r"></div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>

          {conversations.length === 0 && (
            <div className="text-center py-8 text-brown-500 dark:text-brown-400">
              <Icon name="message" className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">{t('chat.noConversations')}</p>
              <p className="text-xs mt-1">{t('chat.clickNewToStart')}</p>
            </div>
          )}
        </div>

      {/* Footer */}
      <div className="p-3 border-t border-white/10 dark:border-white/5 mt-auto">
        <div className="text-xs text-brown-400 dark:text-white/40 text-center">
          {conversations.length} {t('chat.conversationsCount')}
        </div>
      </div>
    </>
  );

  // Embedded mode - just return content without wrapper
  if (embedded) {
    return (
      <div className="flex flex-col h-full">
        {sidebarContent}
      </div>
    );
  }

  // Normal mode with overlay and positioning
  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden" 
          onClick={onClose}
        />
      )}
      
      {/* Glass Sidebar */}
      <div className={`
        glass-sidebar fixed top-0 left-0 h-full w-80 z-50 flex flex-col
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:hidden
      `}>
        {sidebarContent}
      </div>
    </>
  );
};

export default ChatSidebar;
