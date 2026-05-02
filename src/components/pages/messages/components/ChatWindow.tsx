import React from 'react';
import Icon from '../../../ui/Icon';
import { Chat, Message } from '../../../../types';
import { groupMessages, isFromMe } from '../utils/messageUtils';
import MessageBubble from './MessageBubble';

interface ChatWindowProps {
  selectedChat: Chat;
  messages: Message[];
  filteredMessages: Message[];
  loadingMessages: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  messagesRef: React.RefObject<HTMLDivElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  handleMessagesScroll: (e: React.UIEvent<HTMLDivElement>) => void;
  scrollMessagesToBottom: (behavior?: ScrollBehavior) => void;
  showScrollMessages: boolean;
  handleRetryMessage: (msg: Message) => void;
  canOpenRoom: boolean;
  user: { id?: string } | null;
  t: (key: string) => string;
}

const ChatWindow: React.FC<ChatWindowProps> = ({
  messages, filteredMessages, loadingMessages,
  hasNextPage, isFetchingNextPage, fetchNextPage,
  messagesRef, messagesEndRef, handleMessagesScroll,
  scrollMessagesToBottom, showScrollMessages,
  handleRetryMessage, canOpenRoom, user, t,
}) => (
  <div
    ref={messagesRef}
    onScroll={handleMessagesScroll}
    className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth"
  >
    {hasNextPage && (
      <div className="flex justify-center py-2">
        <button
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
          className="text-[10px] text-brown-400 hover:text-brown-600 transition-colors bg-white/5 px-3 py-1 rounded-full"
        >
          {isFetchingNextPage ? t('common.loading') : t('messages.loadOlder')}
        </button>
      </div>
    )}

    {loadingMessages ? (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brown-600 dark:border-brown-400"></div>
      </div>
    ) : messages.length > 0 ? (
      (() => {
        const groups = groupMessages(filteredMessages);
        return groups.map((group, gIdx) => (
          <div key={`group-${gIdx}`} className="space-y-1">
            {group.messages.map((message: Message, mIdx) => {
              const isOwnMessage = isFromMe(message, user);
              const isLastInGroup = mIdx === group.messages.length - 1;
              const isFirstInGroup = mIdx === 0;
              return (
                <div key={message.id}>
                  <MessageBubble
                    message={message}
                    isOwnMessage={isOwnMessage}
                    showAvatar={isLastInGroup}
                    showSenderName={isFirstInGroup}
                    onRetry={handleRetryMessage}
                    canOpenRoom={canOpenRoom}
                  />
                </div>
              );
            })}
          </div>
        ));
      })()
    ) : (
      <div className="flex flex-col items-center justify-center h-full text-center py-20 opacity-60">
        <div className="w-16 h-16 rounded-full bg-brown-100/50 dark:bg-white/5 flex items-center justify-center mb-4">
          <Icon name="chat" className="h-8 w-8 text-brown-400" />
        </div>
        <p className="text-base font-medium text-brown-800 dark:text-brown-200">
          {t('messages.sayHiPartner') || "Say hi to your new partner!"}
        </p>
        <p className="text-sm text-brown-500 dark:text-brown-400 mt-1">
          {t('messages.startConversation') || "Start a productive conversation today!"}
        </p>
      </div>
    )}
    <div ref={messagesEndRef} />
    {showScrollMessages && (
      <button
        onClick={() => scrollMessagesToBottom('smooth')}
        className="sticky bottom-2 left-1/2 -translate-x-1/2 w-8 h-8 bg-brown-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-brown-700 transition-all z-10 mx-auto"
        aria-label={t('common.scrollToBottom') || "Scroll to bottom"}
      >
        <Icon name="chevron-down" className="h-4 w-4" />
      </button>
    )}
  </div>
);

export default ChatWindow;
