import { TimeSlot } from '../../../types';

export interface ProfileProps {
  viewingUserId?: string;
  onBack?: () => void;
  onViewProfile?: (userId: string) => void;
}

export type StudyLevel = 'beginner' | 'intermediate' | 'advanced';
export type StudyStyle = 'visual' | 'auditory' | 'kinesthetic' | 'reading';

export interface EditForm {
  username: string;
  nickname: string;
  bio: string;
  location: string | { city: string; country: string };
  university: string;
  major: string;
  phoneNumber: string;
  country: string;
  age: number | string;
  dateOfBirth?: string;
  department: string;
  academicYear: string;
  expectedGraduation: string;
  experiences: string;
  interests: string;
  subjects: string;
  availableTimes: TimeSlot[];
  level: StudyLevel;
  studyStyle: StudyStyle;
}

export const PREFERRED_COUNTRY_CODES = [
  'OM', 'AE', 'SA', 'QA', 'BH', 'KW', 'PS', 'JO', 'IQ', 'SY', 'LB', 'YE', 'EG', 'SD', 'LY', 'DZ', 'TN', 'MA', 'MR', 'SO', 'DJ', 'PK', 'IN', 'BD', 'US', 'GB', 'AU', 'CN', 'JP', 'KR', 'PH', 'RU', 'DE', 'FR', 'ES', 'TR'
];
