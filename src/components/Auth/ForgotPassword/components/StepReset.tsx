import React from 'react';
import Icon from '../../../ui/Icon';
import type { Step1Data, Step2Data } from '../types';

interface StepResetProps {
  step1Data: Step1Data;
  step2Data: Step2Data;
  setStep2Data: React.Dispatch<React.SetStateAction<Step2Data>>;
  loading: boolean;
  setError: (e: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  showConfirmPassword: boolean;
  setShowConfirmPassword: (v: boolean) => void;
  countdown: number;
  onSubmit: (e: React.FormEvent) => void;
  onResendOTP: () => void;
  onBack: () => void;
  isDark: boolean;
  t: (key: string) => string;
}

const StepReset: React.FC<StepResetProps> = ({
  step1Data, step2Data, setStep2Data, loading, setError,
  showPassword, setShowPassword, showConfirmPassword, setShowConfirmPassword,
  countdown, onSubmit, onResendOTP, onBack, isDark, t,
}) => (
  <form onSubmit={onSubmit} className="space-y-6">
    {/* OTP Input */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('auth.verificationCode')}
      </label>
      <div className="relative glass-form">
        <Icon
          name="shield"
          className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
          style={{ color: isDark ? '#a18072' : '#374151' }}
        />
        <input
          type="text"
          value={step2Data.otp}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, '').slice(0, 6);
            setStep2Data(prev => ({ ...prev, otp: value }));
            setError('');
          }}
          className="relative z-0 w-full pl-10 pr-4 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all text-center text-lg tracking-widest"
          placeholder="000000"
          maxLength={6}
          required
        />
      </div>
      <div className="flex items-center justify-between mt-2">
        <p className="text-sm text-brown-600 dark:text-brown-400">
          {t('auth.sentVerificationCode')} {step1Data.contactType === 'phone' ? step1Data.selectedCountry.dialCode + step1Data.contact : step1Data.contact}
        </p>
        <button
          type="button"
          onClick={onResendOTP}
          disabled={countdown > 0 || loading}
          className="text-sm text-brown-600 dark:text-brown-400 hover:text-brown-700 dark:hover:text-brown-300 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {countdown > 0 ? `${countdown}s` : t('auth.resendCode') || 'Resend'}
        </button>
      </div>
    </div>

    {/* New Password */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('auth.newPassword')}
      </label>
      <div className="relative glass-form">
        <Icon
          name="lock"
          className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
          style={{ color: isDark ? '#a18072' : '#374151' }}
        />
        <input
          type={showPassword ? 'text' : 'password'}
          value={step2Data.newPassword}
          onChange={(e) => {
            setStep2Data(prev => ({ ...prev, newPassword: e.target.value }));
            setError('');
          }}
          className="relative z-0 w-full pl-10 pr-12 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all"
          placeholder={t('auth.enterNewPassword')}
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="auth-field-icon absolute right-3 top-1/2 transform -translate-y-1/2 z-10 hover:text-gray-800 dark:hover:text-gray-800"
          style={{ color: isDark ? '#a18072' : '#374151' }}
        >
          <Icon name={showPassword ? 'eye-off' : 'eye'} className="h-5 w-5" />
        </button>
      </div>
    </div>

    {/* Confirm Password */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('auth.confirmNewPassword')}
      </label>
      <div className="relative glass-form">
        <Icon
          name="lock"
          className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
          style={{ color: isDark ? '#a18072' : '#374151' }}
        />
        <input
          type={showConfirmPassword ? 'text' : 'password'}
          value={step2Data.confirmPassword}
          onChange={(e) => {
            setStep2Data(prev => ({ ...prev, confirmPassword: e.target.value }));
            setError('');
          }}
          className="relative z-0 w-full pl-10 pr-12 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all"
          placeholder={t('auth.confirmNewPasswordPlaceholder')}
          required
        />
        <button
          type="button"
          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
          className="auth-field-icon absolute right-3 top-1/2 transform -translate-y-1/2 z-10 hover:text-gray-800 dark:hover:text-gray-800"
          style={{ color: isDark ? '#a18072' : '#374151' }}
        >
          <Icon name={showConfirmPassword ? 'eye-off' : 'eye'} className="h-5 w-5" />
        </button>
      </div>
    </div>

    <div className="flex space-x-3">
      <button
        type="button"
        onClick={onBack}
        className="flex-1 border border-brown-300 dark:border-brown-600 text-brown-700 dark:text-brown-300 py-3 rounded-lg font-semibold hover:bg-brown-50 dark:hover:bg-brown-800 transition-all"
      >
        {t('common.back')}
      </button>
      <button
        type="submit"
        disabled={loading || !step2Data.otp || !step2Data.newPassword || !step2Data.confirmPassword}
        className="flex-1 bg-gradient-brown text-white py-3 rounded-lg font-semibold hover:opacity-90 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
      >
        {loading ? (
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
            {t('auth.resettingPassword') || 'Resetting...'}
          </div>
        ) : (
          t('auth.resetPassword')
        )}
      </button>
    </div>
  </form>
);

export default StepReset;
