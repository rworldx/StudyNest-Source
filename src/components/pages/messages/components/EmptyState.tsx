import React from 'react';
import Icon from '../../../ui/Icon';

interface EmptyStateProps {
  t: (key: string) => string;
}

const EmptyState: React.FC<EmptyStateProps> = ({ t }) => (
  <div className="flex-1 flex items-center justify-center">
    <div className="text-center max-w-md px-8">
      <div className="relative mb-8">
        <div className="absolute inset-0 bg-gradient-to-br from-brown-400/20 to-transparent blur-3xl rounded-full"></div>
        <Icon name="chat" className="relative h-24 w-24 mx-auto text-brown-400 dark:text-white/20" />
      </div>
      <h3 className="text-2xl font-light text-brown-800 dark:text-white mb-3">
        StudyNest Messages
      </h3>
      <p className="text-brown-500 dark:text-white/50 mb-6">
        {t('messages.selectConversation')}
      </p>
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 dark:bg-white/5 text-xs text-brown-500 dark:text-white/40">
        <Icon name="lock" className="h-3 w-3" />
        End-to-end encrypted
      </div>
    </div>
  </div>
);

export default EmptyState;
