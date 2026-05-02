// ── API Service: Assembled Facade ───────────────────────────────────────────
// This module composes all domain services into a single `apiService` object
// that preserves the exact same public API surface as the original monolith.

// Force interceptor registration (side-effect import)
import './interceptors';

import { apiClient } from './client';
import { normalizePath } from './config';

// Domain service modules
import { AuthService } from './modules/auth.service';
import { UsersService } from './modules/users.service';
import { PartnersService } from './modules/partners.service';
import { SessionsService } from './modules/sessions.service';
import { ConversationsService } from './modules/conversations.service';
import { NotesService } from './modules/notes.service';
import { MeetingsService } from './modules/meetings.service';
import { NotificationsService } from './modules/notifications.service';
import { AIService } from './modules/ai.service';
import { UploadsService } from './modules/uploads.service';

// ── Re-export all types for backward compatibility ──────────────────────────

export type {
  BackendUser,
  BackendChat,
  BackendMessage,
  BackendSession,
  BackendAttachment,
  BackendNote,
  BackendComment,
  BackendPartnerRequest,
  BackendMeeting,
} from './types/backend';

export type {
  BackendResponse,
  UserHints,
  ApiFieldError,
  ApiErrorResponse,
  ApiResponse,
} from './types/common';

export type {
  LoginCredentials,
  RegisterData,
  OnboardingInitResponse,
  OnboardingStepData,
  OnboardingCompleteResponse,
  GoogleAuthData,
  AuthResponse,
} from './types/auth';

export type {
  Message,
  Chat,
  StudySession,
} from './types/conversations';

// ── Compose the facade ─────────────────────────────────────────────────────

const auth = new AuthService();
const users = new UsersService();
const partners = new PartnersService();
const sessions = new SessionsService();
const conversations = new ConversationsService();
const notes = new NotesService();
const meetings = new MeetingsService();
const notifications = new NotificationsService();
const ai = new AIService();
const uploads = new UploadsService();

// Build a single object with the same method names as the original ApiService class
const apiService = {

  // Generic GET/POST helpers
  async get<T = unknown>(url: string, config?: Record<string, unknown>) {
    const response = await apiClient.get<T>(normalizePath(url), config);
    return response.data;
  },
  async post<T = unknown>(url: string, data?: unknown, config?: Record<string, unknown>) {
    const response = await apiClient.post<T>(normalizePath(url), data, config);
    return response.data;
  },

  // ── Auth ──────────────────────────────────────────────
  login: auth.login.bind(auth),
  register: auth.register.bind(auth),
  logout: auth.logout.bind(auth),
  getCurrentUser: auth.getCurrentUser.bind(auth),
  checkUsername: auth.checkUsername.bind(auth),
  verifyOTP: auth.verifyOTP.bind(auth),
  checkUsernameExists: auth.checkUsernameExists.bind(auth),
  forgotPassword: auth.forgotPassword.bind(auth),
  resetPassword: auth.resetPassword.bind(auth),
  request2FAEnable: auth.request2FAEnable.bind(auth),
  verify2FAEnable: auth.verify2FAEnable.bind(auth),
  disable2FA: auth.disable2FA.bind(auth),
  verify2FALogin: auth.verify2FALogin.bind(auth),
  request2FALogin: auth.request2FALogin.bind(auth),
  refreshToken: auth.refreshToken.bind(auth),
  loginWithGoogle: auth.loginWithGoogle.bind(auth),
  registerWithGoogle: auth.registerWithGoogle.bind(auth),
  onboardingStep: auth.onboardingStep.bind(auth),
  onboardingComplete: auth.onboardingComplete.bind(auth),
  onboardingStatus: auth.onboardingStatus.bind(auth),
  onboardingCheckUsername: auth.onboardingCheckUsername.bind(auth),
  linkGoogleAccount: auth.linkGoogleAccount.bind(auth),
  unlinkGoogleAccount: auth.unlinkGoogleAccount.bind(auth),
  sendEmailVerification: auth.sendEmailVerification.bind(auth),
  verifyEmail: auth.verifyEmail.bind(auth),
  verifyExistingEmail: auth.verifyExistingEmail.bind(auth),
  requestEmailChange: auth.requestEmailChange.bind(auth),
  confirmEmailChange: auth.confirmEmailChange.bind(auth),
  requestPhoneVerification: auth.requestPhoneVerification.bind(auth),
  verifyPhone: auth.verifyPhone.bind(auth),
  removePhone: auth.removePhone.bind(auth),
  getPhoneStatus: auth.getPhoneStatus.bind(auth),
  requestPhoneChange: auth.requestPhoneChange.bind(auth),
  confirmPhoneChange: auth.confirmPhoneChange.bind(auth),
  changePassword: auth.changePassword.bind(auth),
  deleteAccount: auth.deleteAccount.bind(auth),
  verifyPasswordResetOTP: auth.verifyPasswordResetOTP.bind(auth),
  getLoginSessions: auth.getLoginSessions.bind(auth),
  terminateSession: auth.terminateSession.bind(auth),
  terminateOtherSessions: auth.terminateOtherSessions.bind(auth),
  toggleSessionTrust: auth.toggleSessionTrust.bind(auth),

  // ── Users ─────────────────────────────────────────────
  updateProfile: users.updateProfile.bind(users),
  tickStreak: users.tickStreak.bind(users),
  checkStreak: users.checkStreak.bind(users),
  getWeeklyActivity: users.getWeeklyActivity.bind(users),
  resetWeeklyActivity: users.resetWeeklyActivity.bind(users),
  resetStudyHours: users.resetStudyHours.bind(users),
  searchUsers: users.searchUsers.bind(users),
  getUserById: users.getUserById.bind(users),
  toggleFocusMode: users.toggleFocusMode.bind(users),
  updateOnlineStatus: users.updateOnlineStatus.bind(users),
  updateMessagingPreferences: users.updateMessagingPreferences.bind(users),
  getBlockedUsers: users.getBlockedUsers.bind(users),
  getMyLikesActivity: users.getMyLikesActivity.bind(users),
  getMyCommentsActivity: users.getMyCommentsActivity.bind(users),

  // ── Partners ──────────────────────────────────────────
  sendPartnerRequest: partners.sendPartnerRequest.bind(partners),
  cancelPartnerRequest: partners.cancelPartnerRequest.bind(partners),
  respondToPartnerRequest: partners.respondToPartnerRequest.bind(partners),
  getPartnerRequests: partners.getPartnerRequests.bind(partners),
  getPartners: partners.getPartners.bind(partners),
  blockUser: partners.blockUser.bind(partners),
  unblockUser: partners.unblockUser.bind(partners),
  reportUser: partners.reportUser.bind(partners),
  removePartner: partners.removePartner.bind(partners),
  discoverPartners: partners.discoverPartners.bind(partners),

  // ── Sessions ──────────────────────────────────────────
  createSession: sessions.createSession.bind(sessions),
  getSessions: sessions.getSessions.bind(sessions),
  joinSession: sessions.joinSession.bind(sessions),
  leaveSession: sessions.leaveSession.bind(sessions),
  deleteSession: sessions.deleteSession.bind(sessions),
  cancelSession: sessions.cancelSession.bind(sessions),
  editSession: sessions.editSession.bind(sessions),
  inviteToSession: sessions.inviteToSession.bind(sessions),
  getSessionById: sessions.getSessionById.bind(sessions),
  getSessionPreview: sessions.getSessionPreview.bind(sessions),
  getMySessionsActivity: sessions.getMySessionsActivity.bind(sessions),

  // ── Conversations ─────────────────────────────────────
  getConversations: conversations.getConversations.bind(conversations),
  getConversationStatus: conversations.getConversationStatus.bind(conversations),
  getMessages: conversations.getMessages.bind(conversations),
  sendMessage: conversations.sendMessage.bind(conversations),
  shareNote: conversations.shareNote.bind(conversations),
  shareSession: conversations.shareSession.bind(conversations),
  createConversation: conversations.createConversation.bind(conversations),
  getOrCreateDirectConversation: conversations.getOrCreateDirectConversation.bind(conversations),
  getConversation: conversations.getConversation.bind(conversations),
  addGroupMembers: conversations.addGroupMembers.bind(conversations),
  removeGroupMember: conversations.removeGroupMember.bind(conversations),
  setAdmin: conversations.setAdmin.bind(conversations),
  updateGroupInfo: conversations.updateGroupInfo.bind(conversations),
  leaveGroup: conversations.leaveGroup.bind(conversations),
  deleteGroup: conversations.deleteGroup.bind(conversations),
  markAllConversationsRead: conversations.markAllConversationsRead.bind(conversations),
  archiveAllConversations: conversations.archiveAllConversations.bind(conversations),
  getArchivedConversations: conversations.getArchivedConversations.bind(conversations),
  getConversationsWithSettings: conversations.getConversationsWithSettings.bind(conversations),
  updateConversationSettings: conversations.updateConversationSettings.bind(conversations),

  // ── Notes ─────────────────────────────────────────────
  getNotes: notes.getNotes.bind(notes),
  getCommunityFeed: notes.getCommunityFeed.bind(notes),
  createNote: notes.createNote.bind(notes),
  getNoteById: notes.getNoteById.bind(notes),
  getNote: notes.getNote.bind(notes),
  getNotePreview: notes.getNotePreview.bind(notes),
  viewNote: notes.viewNote.bind(notes),
  deleteNote: notes.deleteNote.bind(notes),
  getComments: notes.getComments.bind(notes),
  addComment: notes.addComment.bind(notes),
  replyToComment: notes.replyToComment.bind(notes),
  likeComment: notes.likeComment.bind(notes),
  likeNote: notes.likeNote.bind(notes),
  getNoteLikes: notes.getNoteLikes.bind(notes),
  saveNote: notes.saveNote.bind(notes),
  unsaveNote: notes.unsaveNote.bind(notes),
  getSavedNotes: notes.getSavedNotes.bind(notes),

  // ── Meetings ──────────────────────────────────────────
  createMeeting: meetings.createMeeting.bind(meetings),
  createInstantMeeting: meetings.createInstantMeeting.bind(meetings),
  getMeetingAccess: meetings.getMeetingAccess.bind(meetings),
  joinMeeting: meetings.joinMeeting.bind(meetings),
  leaveMeeting: meetings.leaveMeeting.bind(meetings),
  endMeeting: meetings.endMeeting.bind(meetings),
  getMeeting: meetings.getMeeting.bind(meetings),
  getMyMeetings: meetings.getMyMeetings.bind(meetings),
  getActiveMeetings: meetings.getActiveMeetings.bind(meetings),
  joinMeetingByAccessCode: meetings.joinMeetingByAccessCode.bind(meetings),
  updateMeetingParticipant: meetings.updateMeetingParticipant.bind(meetings),
  updateMeetingSettings: meetings.updateMeetingSettings.bind(meetings),
  healthCheck: meetings.healthCheck.bind(meetings),

  // ── Notifications ─────────────────────────────────────
  getNotifications: notifications.getNotifications.bind(notifications),
  getUnreadCount: notifications.getUnreadCount.bind(notifications),
  getNotificationCounts: notifications.getNotificationCounts.bind(notifications),
  getNotificationPreview: notifications.getNotificationPreview.bind(notifications),
  markNotificationAsRead: notifications.markNotificationAsRead.bind(notifications),
  markAllNotificationsAsRead: notifications.markAllNotificationsAsRead.bind(notifications),
  deleteNotification: notifications.deleteNotification.bind(notifications),
  clearReadNotifications: notifications.clearReadNotifications.bind(notifications),
  getNotificationSettings: notifications.getNotificationSettings.bind(notifications),
  updateNotificationSettings: notifications.updateNotificationSettings.bind(notifications),
  registerPushToken: notifications.registerPushToken.bind(notifications),
  unregisterPushToken: notifications.unregisterPushToken.bind(notifications),

  // ── AI ────────────────────────────────────────────────
  sendAIMessage: ai.sendAIMessage.bind(ai),
  analyzeAIFile: ai.analyzeAIFile.bind(ai),
  generateAITitle: ai.generateAITitle.bind(ai),

  // ── Uploads ───────────────────────────────────────────
  uploadGroupAvatar: uploads.uploadGroupAvatar.bind(uploads),
  uploadUserAvatar: uploads.uploadUserAvatar.bind(uploads),
  uploadNoteAttachment: uploads.uploadNoteAttachment.bind(uploads),
  uploadConversationMedia: uploads.uploadConversationMedia.bind(uploads),
};

export { apiService };
export default apiService;
