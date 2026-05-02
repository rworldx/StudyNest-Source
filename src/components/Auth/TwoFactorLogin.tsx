import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import OTPInput from '../common/OTPInput';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';

interface TwoFactorLoginProps {
  tempToken: string;
  onVerificationSuccess: () => void;
  onBack: () => void;
}

/**
 * 🔐 Two-Factor Authentication Login Component
 * 
 * Features:
 * - Support for all 2FA methods (SMS, Email, Authenticator)
 * - Backup codes support
 * - Resend code functionality
 * - Trust device option
 * - Error handling with attempt limits
 */
const TwoFactorLogin: React.FC<TwoFactorLoginProps> = ({
  tempToken,
  onVerificationSuccess,
  onBack
}) => {
  const { t } = useLanguage();
  const { verify2FALogin } = useAuth();

  const [code, setCode] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [trustDevice, setTrustDevice] = useState(false);
  const [codeSent, setCodeSent] = useState(false);

  const maxAttempts = 3;

  const handleVerification = async () => {
    if (!code.trim()) return;

    setLoading(true);
    setError('');

    try {
      await verify2FALogin(tempToken, code, trustDevice);
      onVerificationSuccess();
    } catch (err: unknown) {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);

      const error = err as { friendly?: { message: string }; message?: string };
      const errMsg = error.friendly?.message || error.message || 'Verification failed.';

      if (newAttempts >= maxAttempts) {
        setError(t('2fa.maxAttemptsReached') || 'Maximum attempts reached. Please refer to support.');
      } else {
        const remaining = maxAttempts - newAttempts;
        setError(`${errMsg} ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setLoading(true);
    setError('');

    try {
      await apiService.request2FALogin(tempToken);
      setCodeSent(true);
      setTimeout(() => setCodeSent(false), 3000);
    } catch (err: unknown) {
      const error = err as { friendly?: { message: string }; message?: string };
      setError(error.friendly?.message || error.message || t('2fa.resendFailed') || 'Failed to resend code. Please try again.');
    } finally {
      setLoading(false);
    }
  };



  const getMethodDescription = () => {
    return t('2fa.emailLoginDesc') || `Enter the code sent to your email`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-md mx-auto p-6 glass-element rounded-2xl"
    >
      {/* Header */}
      <div className="text-center mb-6">
        <div className="w-16 h-16 bg-brown-100 dark:bg-brown-800 rounded-full flex items-center justify-center mx-auto mb-4">
          <Icon name="envelope" className="h-8 w-8 text-brown-600 dark:text-brown-400" />
        </div>
        <h2 className="text-xl font-bold text-brown-900 dark:text-brown-100 mb-2">
          {t('2fa.verificationRequired') || 'Verification Required'}
        </h2>
        <p className="text-brown-600 dark:text-brown-400 text-sm">
          {getMethodDescription()}
        </p>
      </div>

      {/* Code Input */}
      <div className="mb-6">
        <OTPInput
          length={useBackupCode ? 9 : 6}
          value={code}
          onChange={setCode}
          onComplete={handleVerification}
          autoFocus
          error={!!error}
          loading={loading}
          placeholder={useBackupCode ? '-' : '○'}
        />
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-red-700 dark:text-red-300 text-sm text-center">{error}</p>
        </div>
      )}

      {/* Success Message for Resend */}
      {codeSent && (
        <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
          <p className="text-green-700 dark:text-green-300 text-sm text-center">
            {t('2fa.codeSent') || 'New code sent successfully!'}
          </p>
        </div>
      )}

      {/* Trust Device Option */}
      <div className="mb-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={trustDevice}
            onChange={(e) => setTrustDevice(e.target.checked)}
            className="w-4 h-4 text-brown-600 rounded"
          />
          <span className="text-sm text-brown-700 dark:text-brown-300">
            {t('2fa.trustDevice') || 'Trust this device for 30 days'}
          </span>
        </label>
      </div>

      {/* Action Buttons */}
      <div className="space-y-3">
        <button
          onClick={handleVerification}
          disabled={loading || !code.trim() || attempts >= maxAttempts}
          className="w-full bg-brown-600 text-white py-3 rounded-lg font-semibold hover:bg-brown-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              {t('common.verifying') || 'Verifying...'}
            </div>
          ) : (
            t('common.verify') || 'Verify'
          )}
        </button>

        {/* Alternative Options */}
        <div className="flex flex-col gap-2">
          {/* Backup Code Toggle */}
          <button
            type="button"
            onClick={() => {
              setUseBackupCode(!useBackupCode);
              setCode('');
              setError('');
            }}
            className="text-brown-600 dark:text-brown-400 hover:text-brown-800 dark:hover:text-brown-200 text-sm font-medium"
          >
            {useBackupCode
              ? (t('2fa.useRegularCode') || 'Use regular code')
              : (t('2fa.useBackupCode') || 'Use backup code')
            }
          </button>

          {/* Resend Code */}
          {!useBackupCode && (
            <button
              type="button"
              onClick={handleResendCode}
              disabled={loading}
              className="text-brown-600 dark:text-brown-400 hover:text-brown-800 dark:hover:text-brown-200 text-sm font-medium"
            >
              {t('2fa.resendCode') || 'Resend code'}
            </button>
          )}

          {/* Back to Login */}
          <button
            type="button"
            onClick={onBack}
            className="text-brown-600 dark:text-brown-400 hover:text-brown-800 dark:hover:text-brown-200 text-sm"
          >
            {t('common.back') || 'Back to login'}
          </button>
        </div>
      </div>

      {/* Help Text */}
      <div className="mt-6 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
        <p className="text-blue-700 dark:text-blue-300 text-xs text-center">
          {useBackupCode
            ? (t('2fa.backupCodeHelp') || 'Enter one of your 8-character backup codes')
            : (t('2fa.codeHelp') || 'Check your messages for the 6-digit verification code')
          }
        </p>
      </div>

      {/* Attempt Counter */}
      {attempts > 0 && attempts < maxAttempts && (
        <div className="mt-2 text-center">
          <p className="text-orange-600 dark:text-orange-400 text-xs">
            {maxAttempts - attempts} {maxAttempts - attempts === 1 ? 'attempt' : 'attempts'} remaining
          </p>
        </div>
      )}
    </motion.div>
  );
};

export default TwoFactorLogin;
