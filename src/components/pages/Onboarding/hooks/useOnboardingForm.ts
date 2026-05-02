import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../../contexts/AuthContext.context';
import { apiService } from '../../../../services/api';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useUsernameCheck } from './useUsernameCheck';
import type { OnboardingData } from '../types';
import type { User } from '../../../../types';

export function useOnboardingForm() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUser, setToken } = useAuth();

  const hasOnboardingToken = !!localStorage.getItem('studynest_onboarding_token');
  const googleProfile = location.state?.googleProfile;

  const STEPS = useMemo(() => [
    { id: 1, title: t('onboarding.step.identity') || 'Identity', icon: 'user', subtitle: t('onboarding.identity.title') || "Let's set up your unique identity." },
    { id: 2, title: t('onboarding.step.matching') || 'Matching', icon: 'users', subtitle: t('onboarding.matching.subtitle') || 'Help us find your perfect study partners.' },
    { id: 3, title: t('onboarding.step.profile') || 'Profile', icon: 'home', subtitle: t('onboarding.completeProfileSubtitle') || 'Tell us more about yourself (Optional).' }
  ], [t]);

  // ── Core state ──
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [data, setData] = useState<OnboardingData>({
    username: '',
    birthDay: '',
    birthMonth: '',
    birthYear: '',
    age: null,
    subjects: [],
    customSubjects: [],
    learningStyle: '',
    studyLevel: 'intermediate',
    nickname: googleProfile?.name || '',
    bio: '',
    country: '',
    city: '',
    educationLevel: '',
    university: '',
    department: '',
    major: '',
    academicYear: '',
    expectedGraduation: '',
    interests: [],
    experiences: '',
    availableTimes: [],
    isPrivate: false
  });

  // ── Username check ──
  const { usernameStatus, setUsernameStatus, usernameError, handleUsernameChange: rawHandleUsernameChange } = useUsernameCheck(data.username, hasOnboardingToken, t);

  const handleUsernameChange = useCallback((value: string) => {
    const cleanValue = rawHandleUsernameChange(value);
    setData(prev => ({ ...prev, username: cleanValue }));
  }, [rawHandleUsernameChange]);

  // ── Photo state ──
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(googleProfile?.picture || null);

  // ── Custom subject input ──
  const [customSubjectInput, setCustomSubjectInput] = useState('');

  // ── Interest input ──
  const [interestInput, setInterestInput] = useState('');

  // ── Guard: redirect if no token and not logged in ──
  useEffect(() => {
    if (!hasOnboardingToken && !user) {
      navigate('/signup', { replace: true });
      return;
    }
    if (hasOnboardingToken) {
      apiService.onboardingStatus().catch((err: unknown) => {
        const error = err as { response?: { data?: { error?: { code?: string } } } };
        const code = error.response?.data?.error?.code;
        if (code === 'PENDING_NOT_FOUND' || code === 'TOKEN_EXPIRED' || code === 'INVALID_TOKEN') {
          localStorage.removeItem('studynest_onboarding_token');
          navigate('/signup', { replace: true, state: { error: 'Your onboarding session expired. Please sign up again.' } });
        }
      });
    }
  }, [hasOnboardingToken, user, navigate]);

  // ── Age calculation ──
  useEffect(() => {
    if (data.birthDay && data.birthMonth && data.birthYear) {
      const birth = new Date(parseInt(data.birthYear), parseInt(data.birthMonth) - 1, parseInt(data.birthDay));
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
        age--;
      }
      if (age >= 0 && age <= 120) {
        setData(prev => ({ ...prev, age }));
      }
    }
  }, [data.birthDay, data.birthMonth, data.birthYear]);

  // ── Days in selected month ──
  const daysInMonth = useMemo(() => {
    const month = parseInt(data.birthMonth);
    const year = parseInt(data.birthYear) || 2000;
    if (!month) return 31;
    return new Date(year, month, 0).getDate();
  }, [data.birthMonth, data.birthYear]);

  // ── Step validation ──
  const canProceed = useMemo(() => {
    if (currentStep === 1) {
      return (
        !!data.username &&
        data.username.length >= 3 &&
        usernameStatus !== 'checking' &&
        usernameStatus !== 'taken' &&
        !usernameError &&
        !!data.birthDay && !!data.birthMonth && !!data.birthYear
      );
    }
    if (currentStep === 2) {
      return (
        (data.subjects.length > 0 || data.customSubjects.length > 0) &&
        !!data.learningStyle &&
        !!data.studyLevel
      );
    }
    return true;
  }, [currentStep, data, usernameStatus, usernameError]);

  // ── Expired session handler ──
  const handleOnboardingExpired = useCallback(() => {
    localStorage.removeItem('studynest_onboarding_token');
    navigate('/signup', { replace: true, state: { error: t('onboarding.sessionExpired') || 'Your onboarding session expired. Please sign up again.' } });
  }, [navigate, t]);

  // ── Save current step draft ──
  const saveCurrentStep = async () => {
    try {
      if (currentStep === 1) {
        await apiService.onboardingStep(1, {
          username: data.username,
          birthYear: data.birthYear,
          birthMonth: data.birthMonth,
          birthDay: data.birthDay,
          age: data.age,
        });
      } else if (currentStep === 2) {
        await apiService.onboardingStep(2, {
          subjects: data.subjects,
          customSubjects: data.customSubjects,
          learningStyle: data.learningStyle,
          studyLevel: data.studyLevel,
        });
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { code?: string; message?: string } } }; message?: string };
      const code = error.response?.data?.error?.code;
      if (code === 'PENDING_NOT_FOUND' || code === 'TOKEN_EXPIRED' || code === 'INVALID_TOKEN') {
        handleOnboardingExpired();
        return;
      }
      const msg = error.response?.data?.error?.message || error.message || 'Failed to save step';
      setError(msg);
      throw err;
    }
  };

  // ── Complete onboarding ──
  const handleComplete = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      await apiService.onboardingStep(3, {
        nickname: data.nickname || undefined,
        bio: data.bio || undefined,
        isPrivate: data.isPrivate,
        university: data.university || undefined,
        department: data.department || undefined,
        major: data.major || undefined,
        academicYear: data.academicYear || undefined,
        expectedGraduation: data.expectedGraduation || undefined,
        country: data.country || undefined,
        city: data.city || undefined,
        interests: data.interests.length > 0 ? data.interests : undefined,
        experiences: data.experiences || undefined,
        availableTimes: data.availableTimes.length > 0 ? data.availableTimes : undefined,
      });

      const result = await apiService.onboardingComplete();

      updateUser(result.user);
      setToken(result.token);
      if (result.refreshToken) localStorage.setItem('studynest_refresh_token', result.refreshToken);

      if (selectedFile) {
        try {
          const form = new FormData();
          form.append('avatar', selectedFile);
          const uploadResult = await apiService.uploadUserAvatar(form);
          if (uploadResult?.url) {
            updateUser({ avatar: uploadResult.url, profileImage: uploadResult.url } as Partial<User>);
          }
        } catch (uploadErr) {
          console.error('Avatar upload failed after onboarding', uploadErr);
        }
      }

      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      console.error('Onboarding error:', err);
      const error = err as { response?: { data?: { error?: { code?: string; message?: string } } }; message?: string };
      const code = error.response?.data?.error?.code;
      if (code === 'USERNAME_TAKEN') {
        setCurrentStep(1);
        setUsernameStatus('taken');
        setError(t('onboarding.usernameTaken') || 'This username was just taken. Please choose another.');
      } else if (code === 'EMAIL_TAKEN') {
        localStorage.removeItem('studynest_onboarding_token');
        navigate('/signup', { replace: true, state: { error: t('onboarding.emailTaken') || 'This email is already in use. Please log in.' } });
        return;
      } else if (code === 'PENDING_NOT_FOUND' || code === 'TOKEN_EXPIRED' || code === 'INVALID_TOKEN') {
        handleOnboardingExpired();
        return;
      } else {
        setError(error.response?.data?.error?.message || error.message || t('common.error') || 'Failed to complete onboarding');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Navigation ──
  const handleNext = async () => {
    if (!canProceed) return;
    if (currentStep < STEPS.length) {
      setIsSubmitting(true);
      try {
        await saveCurrentStep();
        setCurrentStep(prev => prev + 1);
        setError('');
      } catch { /* error already set */ } finally {
        setIsSubmitting(false);
      }
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(prev => prev - 1);
  };

  // ── Photo upload ──
  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);

    if (user) {
      try {
        const form = new FormData();
        form.append('avatar', file);
        const result = await apiService.uploadUserAvatar(form);
        if (result?.url) {
          setData(prev => ({ ...prev, avatar: result.url }));
        }
      } catch (err) {
        console.error('Avatar upload failed', err);
        setError(t('common.error') || 'Failed to upload image');
      }
    } else {
      setSelectedFile(file);
    }
  };

  // ── Array helpers ──
  const toggleArrayItem = (array: string[], item: string) => {
    return array.includes(item) ? array.filter(i => i !== item) : [...array, item];
  };

  const addCustomSubject = () => {
    const trimmed = customSubjectInput.trim();
    if (trimmed && !data.customSubjects.includes(trimmed) && !data.subjects.includes(trimmed)) {
      setData(prev => ({ ...prev, customSubjects: [...prev.customSubjects, trimmed] }));
      setCustomSubjectInput('');
    }
  };

  const removeCustomSubject = (subject: string) => {
    setData(prev => ({ ...prev, customSubjects: prev.customSubjects.filter(s => s !== subject) }));
  };

  const addInterest = () => {
    const trimmed = interestInput.trim();
    if (trimmed && !data.interests.includes(trimmed)) {
      setData(prev => ({ ...prev, interests: [...prev.interests, trimmed] }));
      setInterestInput('');
    }
  };

  // ── Time slot helpers ──
  const addTimeSlot = () => {
    setData(prev => ({ ...prev, availableTimes: [...prev.availableTimes, { day: 'Monday', startTime: '09:00', endTime: '17:00' }] }));
  };

  const removeTimeSlot = (index: number) => {
    setData(prev => ({ ...prev, availableTimes: prev.availableTimes.filter((_, i) => i !== index) }));
  };

  const updateTimeSlot = (index: number, field: string, value: string) => {
    setData(prev => ({
      ...prev,
      availableTimes: prev.availableTimes.map((slot, i) => i === index ? { ...slot, [field]: value } : slot)
    }));
  };

  return {
    t,
    STEPS,
    currentStep,
    isSubmitting,
    error,
    data,
    setData,
    canProceed,
    handleNext,
    handleBack,
    handleComplete,
    // Username
    usernameStatus,
    usernameError,
    handleUsernameChange,
    // Photo
    photoPreview,
    handlePhotoUpload,
    // Subjects
    customSubjectInput,
    setCustomSubjectInput,
    addCustomSubject,
    removeCustomSubject,
    toggleArrayItem,
    // Interests
    interestInput,
    setInterestInput,
    addInterest,
    // Time slots
    addTimeSlot,
    removeTimeSlot,
    updateTimeSlot,
    // Birth date
    daysInMonth,
  };
}
