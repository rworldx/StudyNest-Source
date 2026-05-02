export interface OnboardingData {
  username: string;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  age: number | null;
  subjects: string[];
  customSubjects: string[];
  learningStyle: string;
  studyLevel: string;
  nickname: string;
  bio: string;
  avatar?: string;
  country: string;
  city: string;
  educationLevel: string;
  university: string;
  department: string;
  major: string;
  academicYear: string;
  expectedGraduation: string;
  interests: string[];
  experiences: string;
  availableTimes: Array<{ day: string; startTime: string; endTime: string }>;
  isPrivate: boolean;
}

export const SUBJECT_OPTIONS = [
  { value: 'Mathematics', key: 'subjects.mathematics' },
  { value: 'Physics', key: 'subjects.physics' },
  { value: 'Chemistry', key: 'subjects.chemistry' },
  { value: 'Biology', key: 'subjects.biology' },
  { value: 'Computer Science', key: 'subjects.computerScience' },
  { value: 'Literature', key: 'subjects.literature' },
  { value: 'History', key: 'subjects.history' },
  { value: 'Economics', key: 'subjects.economics' },
  { value: 'Engineering', key: 'subjects.engineering' },
  { value: 'Medicine', key: 'subjects.medicine' },
  { value: 'Law', key: 'subjects.law' },
  { value: 'Psychology', key: 'subjects.psychology' },
  { value: 'Art & Design', key: 'subjects.art' },
  { value: 'Languages', key: 'subjects.languages' },
];

export const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Shared iOS glass input styles
export const GLASS_INPUT_CLASS = `w-full px-5 py-4 rounded-2xl border-[0.5px] text-[15px] font-medium transition-all duration-300 outline-none
    bg-white/60 dark:bg-white/[0.06] backdrop-blur-xl
    border-brown-200/50 dark:border-white/[0.08]
    placeholder:text-brown-400/60 dark:placeholder:text-brown-500/50
    focus:ring-2 focus:ring-brown-400/40 focus:border-brown-400/60`;

export const GLASS_SELECT_CLASS = `px-4 py-4 rounded-2xl border-[0.5px] text-[15px] font-medium transition-all duration-300 outline-none appearance-none
    bg-white/60 dark:bg-white/[0.06] backdrop-blur-xl
    border-brown-200/50 dark:border-white/[0.08]
    focus:ring-2 focus:ring-brown-400/40 focus:border-brown-400/60`;

export const LABEL_CLASS = "block text-[13px] font-semibold tracking-wide uppercase text-brown-500 dark:text-brown-400 mb-2";
