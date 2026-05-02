import React from 'react';
import { createPortal } from 'react-dom';
import { useMessagesPage } from './hooks/useMessagesPage';
import ChatList from './components/ChatList';
import ChatHeader from './components/ChatHeader';
import ChatWindow from './components/ChatWindow';
import MessageComposer from './components/MessageComposer';
import EmptyState from './components/EmptyState';
import MessagesModals from './components/MessagesModals';
import FullScreenChatOverlay from './components/FullScreenChatOverlay';
import { resolveOtherParticipant } from './utils/messageUtils';

const Messages: React.FC = () => {
  const s = useMessagesPage();

  if (s.chatsError) {
    return (
      <div className="h-full bg-gradient-warm dark:bg-gradient-to-br dark:from-brown-900 dark:via-silver-900 dark:to-brown-800 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">{(s.chatsError as Error)?.message || 'Failed to load chats'}</p>
          <button onClick={() => s.refetch()} className="px-4 py-2 bg-brown-600 text-white rounded-lg hover:bg-brown-700">
            {s.t('common.tryAgain') || 'Try Again'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative p-4 md:p-6" style={{ height: 'calc(100vh - 4rem)' }}>
      <div className="h-full flex flex-col md:flex-row gap-4 pb-24">
        <ChatList
          sortedChats={s.sortedChats}
          archivedChats={s.archivedChats}
          selectedChat={s.selectedChat}
          activeTab={s.activeTab}
          setActiveTab={s.setActiveTab}
          loading={s.loading}
          loadingArchived={s.loadingArchived}
          searchTerm={s.searchTerm}
          setSearchTerm={s.setSearchTerm}
          showChatMenu={s.showChatMenu}
          setShowChatMenu={s.setShowChatMenu}
          chatListRef={s.chatListRef}
          handleChatListScroll={s.handleChatListScroll}
          scrollChatListToBottom={s.scrollChatListToBottom}
          showScrollChatList={s.showScrollChatList}
          handleChatSelect={s.handleChatSelect}
          handleCreateRoom={s.handleCreateRoom}
          handleUnarchiveChat={s.handleUnarchiveChat}
          setShowCreateGroup={s.setShowCreateGroup}
          setShowInviteToSession={s.setShowInviteToSession}
          setShowConfirmClearChat={s.setShowConfirmClearChat}
          setShowConfirmRemovePartner={s.setShowConfirmRemovePartner}
          setShowConfirmBlock={s.setShowConfirmBlock}
          showActionsMenu={s.showActionsMenu}
          setShowActionsMenu={s.setShowActionsMenu}
          setShowBlockedContacts={s.setShowBlockedContacts}
          sortBy={s.sortBy}
          setSortBy={s.setSortBy}
          filterCategory={s.filterCategory}
          setFilterCategory={s.setFilterCategory}
          focusModeEnabled={s.focusModeEnabled}
          setFocusModeEnabled={s.setFocusModeEnabled}
          chatStatus={s.chatStatus}
          canOpenRoom={s.canOpenRoom}
          userId={s.user?.id}
          navigate={s.navigate}
          refetch={s.refetch}
          timeTick={s.timeTick}
          t={s.t}
        />

        <div className="flex-1 flex flex-col glass-messages-chat rounded-2xl overflow-hidden">
          {s.selectedChat ? (
            <>
              <ChatHeader
                selectedChat={s.selectedChat}
                userId={s.user?.id}
                typingUsers={s.typingUsers}
                canOpenRoom={s.canOpenRoom}
                showSearch={s.showSearch}
                setShowSearch={s.setShowSearch}
                messageSearchTerm={s.messageSearchTerm}
                setMessageSearchTerm={s.setMessageSearchTerm}
                handleCreateRoom={s.handleCreateRoom}
                setShowGroupInfo={s.setShowGroupInfo}
                navigate={s.navigate}
                t={s.t}
              />
              <ChatWindow
                selectedChat={s.selectedChat}
                messages={s.messages}
                filteredMessages={s.filteredMessages}
                loadingMessages={s.loadingMessages}
                hasNextPage={s.hasNextPage}
                isFetchingNextPage={s.isFetchingNextPage}
                fetchNextPage={s.fetchNextPage}
                messagesRef={s.messagesRef}
                messagesEndRef={s.messagesEndRef}
                handleMessagesScroll={s.handleMessagesScroll}
                scrollMessagesToBottom={s.scrollMessagesToBottom}
                showScrollMessages={s.showScrollMessages}
                handleRetryMessage={s.handleRetryMessage}
                canOpenRoom={s.canOpenRoom}
                user={s.user}
                t={s.t}
              />
              <MessageComposer
                selectedChat={s.selectedChat}
                chatStatus={s.chatStatus}
                userId={s.user?.id}
                messageInput={s.messageInput}
                handleInputChange={s.handleInputChange}
                handleSendMessage={s.handleSendMessage}
                isRecording={s.isRecording}
                startRecording={s.startRecording}
                sendRecording={s.sendRecording}
                cancelRecording={s.cancelRecording}
                analyserRef={s.analyserRef}
                elapsedMs={s.elapsedMs}
                isLimited={s.isLimited}
                showMediaZone={s.showMediaZone}
                setShowMediaZone={s.setShowMediaZone}
                refetch={s.refetch}
                refetchMessages={s.refetchMessages}
                navigate={s.navigate}
                t={s.t}
              />
            </>
          ) : (
            <EmptyState t={s.t} />
          )}
        </div>
      </div>

      {/* Full-screen chat overlay for mobile */}
      {s.selectedChat && createPortal(
        <FullScreenChatOverlay
          chat={s.selectedChat}
          messages={s.messages}
          loading={s.loadingMessages}
          onBack={() => s.setSelectedChat(null)}
          messageInput={s.messageInput}
          setMessageInput={s.handleInputChange}
          onSend={s.handleSendMessage}
          onRetryMessage={s.handleRetryMessage}
          userId={s.user?.id}
          onJoinRoom={() => s.handleCreateRoom(s.selectedChat!)}
          onShowMenu={() => s.setShowGroupInfo(true)}
          chatStatus={s.chatStatus}
          onSendPartnerRequest={() => {
            const other = resolveOtherParticipant(s.selectedChat, s.user?.id);
            if (other?.id) s.navigate(`/profile/${other.id}`);
          }}
          isRecording={s.isRecording}
          onStartRecording={s.startRecording}
          onSendRecording={s.sendRecording}
          onCancelRecording={s.cancelRecording}
          analyserRef={s.analyserRef}
          elapsedMs={s.elapsedMs}
          canOpenRoom={s.canOpenRoom}
        />, document.body)
      }

      <MessagesModals
        selectedChat={s.selectedChat}
        userId={s.user?.id}
        showCreateGroup={s.showCreateGroup}
        setShowCreateGroup={s.setShowCreateGroup}
        showGroupInfo={s.showGroupInfo}
        setShowGroupInfo={s.setShowGroupInfo}
        showInviteToSession={s.showInviteToSession}
        setShowInviteToSession={s.setShowInviteToSession}
        showBlockedContacts={s.showBlockedContacts}
        setShowBlockedContacts={s.setShowBlockedContacts}
        showConfirmRemovePartner={s.showConfirmRemovePartner}
        setShowConfirmRemovePartner={s.setShowConfirmRemovePartner}
        showConfirmClearChat={s.showConfirmClearChat}
        setShowConfirmClearChat={s.setShowConfirmClearChat}
        showConfirmBlock={s.showConfirmBlock}
        setShowConfirmBlock={s.setShowConfirmBlock}
        showReportModal={s.showReportModal}
        setShowReportModal={s.setShowReportModal}
        handleRemovePartner={s.handleRemovePartner}
        handleClearChatForMe={s.handleClearChatForMe}
        handleBlockUser={s.handleBlockUser}
        handleReportUser={s.handleReportUser}
        mutateChats={s.mutateChats}
        setSelectedChat={s.setSelectedChat}
        refetch={s.refetch}
        navigate={s.navigate}
        t={s.t}
      />
    </div>
  );
};

export default Messages;
