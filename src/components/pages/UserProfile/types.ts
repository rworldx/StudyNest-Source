import { BackendUser } from '../../../services/api';

export interface UserProfileProps {
  userId?: string | null;
  username?: string | null;
}

export type ProfileUser = BackendUser & {
  partnerRequestId?: string;
  preferences?: {
    privacy?: {
      showEmail?: boolean;
      showPhone?: boolean;
      showOnlineStatus?: boolean;
      showStudyActivity?: boolean;
    };
  };
};
