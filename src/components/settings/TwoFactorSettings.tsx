import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { apiService } from '../../services/api';
import Icon from '../ui/Icon';
import { motion, AnimatePresence } from 'framer-motion';

export const TwoFactorSettings: React.FC = () => {
    const { user, updateUser } = useAuth();
    const { t } = useLanguage();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalType, setModalType] = useState<'enable' | 'disable' | 'backup'>('enable');

    // Enable Steps: 1: Info, 2: Password, 3: Send Code, 4: OTP, 5: Success/Backup
    const [currentStep, setCurrentStep] = useState(1);
    const [password, setPassword] = useState('');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [backupCodes, setBackupCodes] = useState<string[]>([]);

    const [isLoading, setIsLoading] = useState(false);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        console.log('[2FA] TwoFactorSettings Mounted');
    }, []);

    // Body scroll lock when modal is open
    useEffect(() => {
        if (isModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isModalOpen]);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    const [countdown, setCountdown] = useState(0);
    const inputRefs = useRef<(HTMLInputElement | null)[]>(Array(6).fill(null));

    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (countdown > 0) {
            timer = setTimeout(() => setCountdown(countdown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [countdown]);

    const resetState = () => {
        setIsModalOpen(false);
        setModalType('enable');
        setCurrentStep(1);
        setPassword('');
        setOtp(['', '', '', '', '', '']);
        setBackupCodes([]);
        setIsLoading(false);
        setError(null);
        setSuccessMsg(null);
        setCountdown(0);
    };

    const handleOpenEnable = () => {
        console.log('[2FA] Opening Enable Modal');
        resetState();
        setModalType('enable');
        setCurrentStep(1);
        setIsModalOpen(true);
    };

    const handleOpenDisable = () => {
        console.log('[2FA] Opening Disable Modal');
        resetState();
        setModalType('disable');
        setIsModalOpen(true);
    };

    const handlePasswordSubmit = async () => {
        if (!password) {
            setError(t('settings.codeInvalid') || 'Password required');
            return;
        }

        if (modalType === 'disable') {
            // In disable mode, wait until they also provide the OTP/Backup code
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            if (currentStep === 2) {
                // Verify password and send code simultaneously
                await apiService.request2FAEnable(password);
                setSuccessMsg(t('settings.2faSendCodeDesc') || 'Code sent successfully!');
                setTimeout(() => setSuccessMsg(null), 3000);
                setCountdown(30);
                setCurrentStep(4);
            }
        } catch (e: unknown) {  
            const error = e as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Incorrect password');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSendCode = async () => {
        if (countdown > 0 || isLoading) return;

        setIsLoading(true);
        setError(null);
        try {
            await apiService.request2FAEnable(password);
            setSuccessMsg(t('settings.2faSendCodeDesc') || 'Code sent successfully!');
            setTimeout(() => setSuccessMsg(null), 3000);
            setCountdown(60); // 60s cooldown for production
            setCurrentStep(4);
        } catch (e: unknown) {  
            const error = e as { friendly?: { code: string; message: string }; message?: string };
            if (error.friendly?.code === 'RATE_LIMIT') {
                setError(t('settings.errorRateLimit') || 'Too many requests. Please try again later.');
            } else {
                setError(error.friendly?.message || error.message || 'Failed to send code');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyEnable = async () => {
        const codeStr = otp.join('');
        if (codeStr.length !== 6) {
            setError('Please enter a 6-digit code');
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const res = await apiService.verify2FAEnable(codeStr);
            if (res.success && res.backupCodes) {
                setBackupCodes(res.backupCodes);
                setCurrentStep(5); // Show backup codes
                updateUser({ twoFactorEnabled: true, twoFactorMethod: 'email' });
            }
        } catch (e: unknown) {  
            const error = e as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Invalid code');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDisableSubmit = async () => {
        const codeStr = otp.join('');
        if (!password || codeStr.length !== 6 && codeStr.length !== 8) { // 6 digit OTP or 8 char backup code
            setError('Please provide password and a valid code');
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            await apiService.disable2FA(password, codeStr);
            updateUser({ twoFactorEnabled: false, twoFactorMethod: 'none' });
            resetState();
        } catch (e: unknown) {  
            const error = e as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Failed to disable 2FA');
        } finally {
            setIsLoading(false);
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        if (value.length > 1) {
            // Handle paste
            const pastedCodes = value.slice(0, 6).split('');
            const newOtp = [...otp];
            for (let i = 0; i < pastedCodes.length; i++) {
                if (index + i < 6) newOtp[index + i] = pastedCodes[i];
            }
            setOtp(newOtp);
            const nextIndex = Math.min(index + pastedCodes.length, 5);
            inputRefs.current[nextIndex]?.focus();
            return;
        }

        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);

        // Auto-advance
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            inputRefs.current[index - 1]?.focus();
        }
    };

    const copyBackupCodes = () => {
        navigator.clipboard.writeText(backupCodes.join('\n'));
        setSuccessMsg('Copied to clipboard');
        setTimeout(() => setSuccessMsg(null), 2000);
    };

    const downloadBackupCodes = () => {
        const element = document.createElement("a");
        const file = new Blob([backupCodes.join('\n')], { type: 'text/plain' });
        element.href = URL.createObjectURL(file);
        element.download = "studynest-backup-codes.txt";
        document.body.appendChild(element); // Required for this to work in FireFox
        element.click();
    };

    return (
        <>
            <button
                onClick={user?.twoFactorEnabled ? handleOpenDisable : handleOpenEnable}
                className="w-full flex items-center justify-between py-3 border-b border-brown-100 dark:border-brown-700 last:border-0 text-left group"
            >
                <div>
                    <p className="text-sm font-medium text-brown-900 dark:text-brown-100">{t('settings.2fa') || 'Two-Factor Authentication'}</p>
                    <p className="text-xs mt-0.5">
                        <span className={user?.twoFactorEnabled ? 'text-green-600 dark:text-green-400' : 'text-brown-500 dark:text-brown-400'}>
                            {user?.twoFactorEnabled ? (t('settings.statusEnabled') || 'Status: Enabled') : (t('settings.statusDisabled') || 'Status: Disabled')}
                        </span>
                    </p>
                </div>
                <Icon name="chevron-right" className="h-4 w-4 text-brown-400 group-hover:text-brown-600 dark:group-hover:text-brown-300 transition-colors flex-shrink-0" />
            </button>

            {isModalOpen && isMounted && createPortal(
                <AnimatePresence mode="wait">
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={(e) => {
                        if (e.target === e.currentTarget && !isLoading) {
                            resetState();
                        }
                    }}>
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            key={`2fa-modal-${modalType}`}
                            aria-labelledby="2fa-modal-title"
                            aria-describedby="2fa-modal-description"
                            className="w-full max-w-md bg-white dark:bg-brown-900 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative"
                        >
                            {/* Header */}
                            <div className="p-4 border-b border-brown-100 dark:border-brown-800 flex items-center justify-between sticky top-0 bg-white dark:bg-brown-900 z-10">
                                <div className="flex flex-col">
                                    <h3 className="text-lg font-bold text-brown-900 dark:text-brown-100" id="2fa-modal-title">
                                        {modalType === 'enable'
                                            ? t('settings.2faSetupTitle') || 'Set Up 2FA'
                                            : t('settings.2faDisableConfirm') || 'Disable 2FA'
                                        }
                                    </h3>
                                    <span className="sr-only" id="2fa-modal-description">
                                        Two-factor authentication setup and management dialog
                                    </span>
                                </div>
                                <button
                                    onClick={resetState}
                                    disabled={isLoading}
                                    className="p-2 text-brown-500 hover:bg-brown-100 dark:hover:bg-brown-800 rounded-full transition-colors disabled:opacity-50"
                                >
                                    <Icon name="x" className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="p-6 overflow-y-auto">
                                {error && (
                                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl text-sm flex items-start gap-2 animate-shake">
                                        <Icon name="shield" className="w-5 h-5 flex-shrink-0" />
                                        <span>{error}</span>
                                    </div>
                                )}
                                {successMsg && (
                                    <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded-xl text-sm flex items-start gap-2">
                                        <Icon name="check" className="w-5 h-5 flex-shrink-0" />
                                        <span>{successMsg}</span>
                                    </div>
                                )}

                                {modalType === 'enable' && (
                                    <div className="space-y-6">
                                        {/* Steps Indicator */}
                                        <div className="flex items-center justify-between mb-8 px-4">
                                            {[1, 2, 4, 5].map((step) => (
                                                <div key={step} className="flex items-center">
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${currentStep >= step ? 'bg-brown-600 text-white shadow-lg scale-110' : 'bg-brown-100 dark:bg-brown-800 text-brown-400'
                                                        }`}>
                                                        {currentStep > step ? <Icon name="check" className="w-5 h-5" /> : (step === 4 ? 3 : (step === 5 ? 4 : step))}
                                                    </div>
                                                    {step < 5 && (
                                                        <div className={`w-12 h-0.5 mx-2 transition-colors duration-300 ${currentStep > step ? 'bg-brown-600' : 'bg-brown-100 dark:bg-brown-800'
                                                            }`} />
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        {currentStep === 1 && (
                                            <div className="space-y-4 text-center">
                                                <div className="w-20 h-20 bg-brown-100 dark:bg-brown-800 rounded-full flex items-center justify-center mx-auto mb-4">
                                                    <Icon name="shield" className="w-10 h-10 text-brown-600" />
                                                </div>
                                                <h4 className="text-xl font-bold text-brown-900 dark:text-brown-100">
                                                    {t('settings.2faSetupTitle') || 'Enable 2FA'}
                                                </h4>
                                                <p className="text-brown-600 dark:text-brown-400">
                                                    {t('settings.2faSetupDesc') || 'Add an extra layer of security to your account.'}
                                                </p>
                                                <button
                                                    onClick={() => setCurrentStep(2)}
                                                    disabled={isLoading}
                                                    className="w-full py-3 bg-brown-600 hover:bg-brown-700 text-white rounded-xl font-medium mt-4 shadow-lg active:scale-95 transition-all outline-none focus:ring-2 focus:ring-brown-500 disabled:opacity-50"
                                                >
                                                    {t('settings.2faContinue') || 'Get Started'}
                                                </button>
                                            </div>
                                        )}

                                        {currentStep === 2 && (
                                            <div className="space-y-4">
                                                <h4 className="font-bold text-brown-900 dark:text-brown-100">{t('settings.2faSetupStep2') || 'Verify Password'}</h4>
                                                <p className="text-sm text-brown-600 dark:text-brown-400">
                                                    {t('settings.2faSetupStep2Desc') || 'Confirm your password to continue.'}
                                                </p>
                                                <input
                                                    type="password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    placeholder="Current password"
                                                    disabled={isLoading}
                                                    className="w-full px-4 py-3 bg-white dark:bg-brown-800 border border-brown-200 dark:border-brown-700 rounded-xl text-brown-900 dark:text-brown-100 outline-none focus:ring-2 focus:ring-brown-500 disabled:opacity-50"
                                                />
                                                <button
                                                    onClick={handlePasswordSubmit}
                                                    disabled={isLoading || !password}
                                                    className="w-full py-3 bg-brown-600 hover:bg-brown-700 disabled:opacity-50 text-white rounded-xl font-medium mt-4 flex justify-center items-center gap-2 shadow-lg active:scale-95 transition-all"
                                                >
                                                    {isLoading && <Icon name="lightning" className="w-5 h-5 animate-spin" />}
                                                    {t('settings.2faContinue') || 'Continue'}
                                                </button>
                                            </div>
                                        )}

                                        {currentStep === 4 && (
                                            <div className="space-y-4">
                                                <h4 className="font-bold text-brown-900 dark:text-brown-100 text-center">{t('settings.2faSetupStep4') || 'Enter OTP'}</h4>
                                                <p className="text-sm text-brown-600 dark:text-brown-400 text-center">
                                                    {t('settings.2faSetupStep4Desc') || 'Enter the 6-digit code sent to your email.'}
                                                </p>

                                                <div className="flex justify-center gap-2">
                                                    {[0, 1, 2, 3, 4, 5].map((index) => (
                                                        <input
                                                            key={index}
                                                            ref={el => inputRefs.current[index] = el}
                                                            type="text"
                                                            maxLength={1}
                                                            value={otp[index]}
                                                            disabled={isLoading}
                                                            onChange={(e) => handleOtpChange(index, e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                                                            onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                                            className="w-12 h-14 text-center text-xl font-bold bg-white dark:bg-brown-800 border border-brown-200 dark:border-brown-700 rounded-xl text-brown-900 dark:text-brown-100 outline-none focus:ring-2 focus:ring-brown-500 disabled:opacity-50"
                                                        />
                                                    ))}
                                                </div>

                                                <div className="text-center pt-2">
                                                    <button
                                                        onClick={handleSendCode}
                                                        disabled={countdown > 0 || isLoading}
                                                        className="text-sm font-medium text-brown-600 dark:text-brown-400 hover:underline disabled:opacity-50"
                                                    >
                                                        {countdown > 0 ? `Resend code in ${countdown}s` : (t('settings.2faResend') || 'Resend code')}
                                                    </button>
                                                </div>

                                                <button
                                                    onClick={handleVerifyEnable}
                                                    disabled={isLoading || otp.join('').length !== 6}
                                                    className="w-full py-3 bg-brown-600 hover:bg-brown-700 disabled:opacity-50 text-white rounded-xl font-medium mt-4 flex justify-center items-center gap-2 shadow-lg"
                                                >
                                                    {isLoading && <Icon name="lightning" className="w-5 h-5 animate-spin" />}
                                                    {t('settings.2faFinish') || 'Verify'}
                                                </button>
                                            </div>
                                        )}

                                        {currentStep === 5 && (
                                            <div className="space-y-4 text-center">
                                                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-full flex items-center justify-center mx-auto mb-2">
                                                    <Icon name="check" className="w-8 h-8" />
                                                </div>
                                                <h4 className="font-bold text-brown-900 dark:text-brown-100">{t('settings.2faSetupStep5') || 'Success & Backup Codes'}</h4>
                                                <p className="text-sm text-brown-600 dark:text-brown-400 pb-2">
                                                    {t('settings.2faSetupStep5Desc') || 'Save these in a safe place. They will only be shown ONCE.'}
                                                </p>

                                                <div className="grid grid-cols-2 gap-2 bg-brown-50 dark:bg-silver-900 p-4 rounded-xl border border-brown-200 dark:border-brown-700 font-mono text-sm text-left">
                                                    {backupCodes.map((code, i) => (
                                                        <div key={i} className="text-brown-800 dark:text-brown-200 tracker-wider">{code}</div>
                                                    ))}
                                                </div>

                                                <div className="flex gap-2 justify-center pt-2">
                                                    <button onClick={copyBackupCodes} disabled={isLoading} className="flex-1 py-2 bg-white dark:bg-brown-800 border border-brown-200 dark:border-brown-700 rounded-xl flex items-center justify-center gap-2 hover:bg-brown-50 dark:hover:bg-brown-700 transition disabled:opacity-50">
                                                        <Icon name="file-text" className="w-4 h-4" /> Copy
                                                    </button>
                                                    <button onClick={downloadBackupCodes} disabled={isLoading} className="flex-1 py-2 bg-white dark:bg-brown-800 border border-brown-200 dark:border-brown-700 rounded-xl flex items-center justify-center gap-2 hover:bg-brown-50 dark:hover:bg-brown-700 transition disabled:opacity-50">
                                                        <Icon name="archive" className="w-4 h-4" /> Download
                                                    </button>
                                                </div>

                                                <button
                                                    onClick={resetState}
                                                    disabled={isLoading}
                                                    className="w-full py-3 bg-brown-600 hover:bg-brown-700 text-white rounded-xl font-medium mt-4 shadow-lg disabled:opacity-50"
                                                >
                                                    {t('settings.2faFinish') || 'Finish Setup'}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {modalType === 'disable' && (
                                    <div className="space-y-4 text-center">
                                        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30 rounded-full flex items-center justify-center mx-auto mb-2 text-red-600 text-3xl">
                                            🔓
                                        </div>
                                        <h4 className="font-bold text-brown-900 dark:text-brown-100">{t('settings.2faDisableConfirm') || 'Disable 2FA'}</h4>
                                        <p className="text-sm text-brown-600 dark:text-brown-400">
                                            {t('settings.2faDisableWarning') || 'Disabling 2FA will reduce your account security.'}
                                        </p>

                                        <div className="space-y-4 mt-4 text-left">
                                            <div>
                                                <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-1">
                                                    Current Password
                                                </label>
                                                <input
                                                    type="password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    placeholder="Password"
                                                    disabled={isLoading}
                                                    className="w-full px-4 py-3 bg-white dark:bg-brown-800 border border-brown-200 dark:border-brown-700 rounded-xl text-brown-900 dark:text-brown-100 outline-none focus:ring-2 focus:ring-brown-500 disabled:opacity-50"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-1">
                                                    Verification Code or Backup Code
                                                </label>
                                                <input
                                                    type="text"
                                                    value={otp.join('').slice(0, 8)}
                                                    disabled={isLoading}
                                                    onChange={(e) => {
                                                        const val = e.target.value.replace(/\s/g, '');
                                                        const newOtp = ['', '', '', '', '', ''];
                                                        for (let i = 0; i < Math.min(val.length, 8); i++) {
                                                            if (i < 6) newOtp[i] = val[i];
                                                            else newOtp.push(val[i]);
                                                        }
                                                        setOtp(newOtp.slice(0, 6));  
                                                    }}
                                                    placeholder="6-digit OTP or 8-char Code"
                                                    className="w-full px-4 py-3 font-mono bg-white dark:bg-brown-800 border border-brown-200 dark:border-brown-700 rounded-xl text-brown-900 dark:text-brown-100 outline-none focus:ring-2 focus:ring-brown-500 disabled:opacity-50"
                                                    aria-label="Verification code or backup code"
                                                />
                                            </div>
                                        </div>

                                        <button
                                            onClick={handleDisableSubmit}
                                            disabled={isLoading || !password || otp.join('').length < 6}
                                            className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-medium mt-6 flex justify-center items-center gap-2 shadow-lg"
                                            aria-label={t('settings.2faDisable') || 'Disable 2FA'}
                                        >
                                            {isLoading && <Icon name="lightning" className="w-5 h-5 animate-spin" />}
                                            {t('settings.2faDisable') || 'Disable 2FA'}
                                        </button>

                                        <button
                                            onClick={resetState}
                                            className="w-full py-3 bg-transparent text-brown-600 hover:text-brown-800 dark:text-brown-400 dark:hover:text-brown-200 font-medium disabled:opacity-50"
                                            disabled={isLoading}
                                            aria-label="Cancel 2FA disable process"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                </AnimatePresence>,
                document.body
            )}
        </>
    );
};
