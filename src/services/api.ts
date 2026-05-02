// ── Compatibility Shim ──────────────────────────────────────────────────────
// This file keeps `import … from '…/services/api'` working across the app.
// All real implementation lives in `./api/` — see api/index.ts for the facade.

export {
  apiService,
  apiService as default,
} from './api/index';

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
} from './api/index';

export type {
  BackendResponse,
  UserHints,
  ApiFieldError,
  ApiErrorResponse,
  ApiResponse,
} from './api/index';

export type {
  LoginCredentials,
  RegisterData,
  OnboardingInitResponse,
  OnboardingStepData,
  OnboardingCompleteResponse,
  GoogleAuthData,
  AuthResponse,
} from './api/index';

export type {
  Message,
  Chat,
  StudySession,
} from './api/index';
