import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../../../contexts/LanguageContext';
import { useTheme } from '../../../../contexts/ThemeContext';
import { validateEmail, getValidationMessage } from '../../../../utils/emailValidation';
import { validateInternationalPhoneNumber } from '../../../../utils/phoneValidation';
import { countries } from '../../../../data/countries';
import api, { UserHints } from '../../../../services/api';
import type { StepId, Step1Data, Step2Data } from '../types';

export function usePasswordReset() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { isDark } = useTheme();

  const [currentStep, setCurrentStep] = useState<StepId>('username');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userHints, setUserHints] = useState<UserHints | null>(null);

  const [step1Data, setStep1Data] = useState<Step1Data>({
    username: '',
    contact: '',
    contactType: 'email',
    selectedCountry: countries.find(c => c.code === 'OM') || countries[0],
  });

  const [step2Data, setStep2Data] = useState<Step2Data>({
    otp: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [contactValidation, setContactValidation] = useState<{ isValid: boolean; message: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Countdown timer for resend OTP
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (countdown > 0) {
      interval = setInterval(() => {
        setCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [countdown]);

  // Validate contact input
  const validateContact = (contact: string, type: 'email' | 'phone') => {
    if (type === 'email') {
      const result = validateEmail(contact, { allowNonGmail: true });
      return { isValid: result.isValid, message: getValidationMessage(result) };
    } else {
      const fullPhone = step1Data.selectedCountry.dialCode + contact;
      const result = validateInternationalPhoneNumber(fullPhone);
      return { isValid: result.isValid, message: result.message };
    }
  };

  const handleContactChange = (value: string) => {
    setStep1Data(prev => ({ ...prev, contact: value }));
    if (value.trim()) {
      const validation = validateContact(value, step1Data.contactType);
      setContactValidation(validation);
    } else {
      setContactValidation(null);
    }
  };

  const validatePassword = (password: string) => {
    if (password.length < 8) {
      return t('auth.passwordMinLength') || 'Password must be at least 8 characters long';
    }
    if (!/(?=.*[a-z])/.test(password)) {
      return t('auth.passwordLowercase') || 'Password must contain at least one lowercase letter';
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      return t('auth.passwordUppercase') || 'Password must contain at least one uppercase letter';
    }
    if (!/(?=.*\d)/.test(password)) {
      return t('auth.passwordNumber') || 'Password must contain at least one number';
    }
    return '';
  };

  // Build contact value (with dial code for phone)
  const getContactValue = () => {
    return step1Data.contactType === 'phone'
      ? step1Data.selectedCountry.dialCode + step1Data.contact
      : step1Data.contact;
  };

  // Step 1: Check username exists
  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.checkUsernameExists(step1Data.username);
      if (data.success && data.data) {
        setUserHints(data.data);
        setCurrentStep('contact');
        setSuccess(data.message || '');
      } else {
        setError(data.error?.message || t('auth.usernameNotFound') || 'Username not found');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error?.response?.data?.error?.message || t('common.networkError') || 'Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Send OTP
  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!contactValidation?.isValid) {
      setError(t('auth.invalidContact') || 'Please enter a valid contact');
      return;
    }
    setLoading(true);
    try {
      const data = await api.forgotPassword(step1Data.username, getContactValue(), step1Data.contactType);
      if (data.success) {
        setCurrentStep('otp');
        setSuccess(data.message || '');
        setCountdown(60);
      } else {
        setError(data.error?.message || t('auth.contactMismatch') || 'Contact does not match account');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error?.response?.data?.error?.message || t('common.networkError') || 'Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Verify OTP and reset password
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const passwordError = validatePassword(step2Data.newPassword);
    if (passwordError) { setError(passwordError); return; }
    if (step2Data.newPassword !== step2Data.confirmPassword) {
      setError(t('auth.passwordMismatch') || 'Passwords do not match');
      return;
    }
    if (!step2Data.otp || step2Data.otp.length !== 6) {
      setError(t('auth.invalidOTP') || 'Please enter a valid 6-digit code');
      return;
    }
    setLoading(true);
    try {
      const data = await api.resetPassword(
        step1Data.username, getContactValue(), step1Data.contactType,
        step2Data.otp, step2Data.newPassword
      );
      if (data.success) {
        setCurrentStep('success');
        setSuccess(t('auth.passwordResetSuccess') || 'Password reset successfully!');
      } else {
        setError(data.error?.message || t('auth.resetFailed') || 'Failed to reset password');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error?.response?.data?.error?.message || t('common.networkError') || 'Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOTP = async () => {
    if (countdown > 0) return;
    setError('');
    setLoading(true);
    try {
      const data = await api.forgotPassword(step1Data.username, getContactValue(), step1Data.contactType);
      if (data.success) {
        setSuccess(t('auth.otpResent') || 'Verification code sent!');
        setCountdown(60);
      } else {
        setError(data.error?.message || t('auth.resendFailed') || 'Failed to resend code');
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      setError(error?.response?.data?.error?.message || t('common.networkError') || 'Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  return {
    t,
    isDark,
    navigate,
    currentStep,
    setCurrentStep,
    loading,
    error,
    setError,
    success,
    userHints,
    step1Data,
    setStep1Data,
    step2Data,
    setStep2Data,
    contactValidation,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    countdown,
    handleContactChange,
    handleUsernameSubmit,
    handleContactSubmit,
    handlePasswordReset,
    handleResendOTP,
  };
}
