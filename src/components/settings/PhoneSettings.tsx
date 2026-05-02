import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';
import CountryCodeDropdown from '../common/CountryCodeDropdown';
import { Country } from '../../data/countries';

// ─── Types ────────────────────────────────────────────────────────────────────

type FlowState = 'idle' | 'enter-phone' | 'verify-otp' | 'remove-confirm';

// ─── Local Types ─────────────────────────────────────────────────────────────

const DEFAULT_COUNTRY: Country = {
    code: 'OM',
    name: 'Oman',
    dialCode: '+968',
    flag: '🇴🇲',
    phoneLength: 8,
    phonePattern: /^[79]\d{7}$/,
    placeholder: '91234567',
};

const RESEND_COOLDOWN = 30; // seconds (mirrors backend)

// ─── Helper ───────────────────────────────────────────────────────────────────

const maskPhone = (phone: string) => {
    const clean = phone.replace(/\s/g, '');
    if (clean.length <= 4) return phone;
    return clean.slice(0, clean.length - 4).replace(/\d/g, '•') + clean.slice(-4);
};

// ─── Component ────────────────────────────────────────────────────────────────

export const PhoneSettings: React.FC = () => {
    const { user, updateProfile } = useAuth();
    const { t } = useLanguage();

    // ── State ──
    const [flowState, setFlowState] = useState<FlowState>('idle');
    const [selectedCountry, setSelectedCountry] = useState<Country>(DEFAULT_COUNTRY);
    const [phoneInput, setPhoneInput] = useState('');
    const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [cooldown, setCooldown] = useState(0);
    const [sentToEmail, setSentToEmail] = useState('');

    const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
    const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

    // Clean up on unmount
    useEffect(() => () => { if (cooldownTimer.current) clearInterval(cooldownTimer.current); }, []);

    // ── Countdown ──
    const startCooldown = useCallback((seconds: number) => {
        setCooldown(seconds);
        if (cooldownTimer.current) clearInterval(cooldownTimer.current);
        cooldownTimer.current = setInterval(() => {
            setCooldown(prev => {
                if (prev <= 1) {
                    clearInterval(cooldownTimer.current!);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    }, []);

    // ── Phone number assembly ──
    const fullPhone = `${selectedCountry.dialCode} ${phoneInput.trim()}`;

    const isPhoneValid = () => {
        const digits = phoneInput.replace(/\D/g, '');
        return digits.length >= 4 && digits.length <= 15;
    };

    // ── OTP string ──
    const otp = otpDigits.join('');

    // ─────────────────────────────────────────────────────────────────────────────
    // FLOW: Request OTP
    // ─────────────────────────────────────────────────────────────────────────────

    const handleRequestOTP = async () => {
        if (!isPhoneValid()) {
            setError('Please enter a valid phone number.');
            return;
        }
        setError('');
        setIsLoading(true);
        try {
            const res = await apiService.requestPhoneVerification(fullPhone);
            setSentToEmail(user?.email || '');
            setFlowState('verify-otp');
            startCooldown(res?.data?.cooldownSeconds ?? RESEND_COOLDOWN);
            setTimeout(() => otpRefs.current[0]?.focus(), 100);
        } catch (err: unknown) {
            const error = err as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Failed to send verification code.');
        } finally {
            setIsLoading(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // FLOW: Resend OTP
    // ─────────────────────────────────────────────────────────────────────────────

    const handleResend = async () => {
        if (cooldown > 0) return;
        setError('');
        setIsLoading(true);
        try {
            const res = await apiService.requestPhoneVerification(fullPhone);
            setSentToEmail(user?.email || '');
            setOtpDigits(['', '', '', '', '', '']);
            startCooldown(res?.data?.cooldownSeconds ?? RESEND_COOLDOWN);
            setTimeout(() => otpRefs.current[0]?.focus(), 100);
        } catch (err: unknown) {
            const error = err as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Failed to resend code.');
        } finally {
            setIsLoading(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // FLOW: Verify OTP
    // ─────────────────────────────────────────────────────────────────────────────

    const handleVerify = async () => {
        if (otp.length !== 6) {
            setError('Please enter the complete 6-digit code.');
            return;
        }
        setError('');
        setIsLoading(true);
        try {
            const res = await apiService.verifyPhone(otp);
            updateProfile({
                phoneNumber: res?.data?.phoneNumber ?? fullPhone,
                isPhoneVerified: true,
            });
            setSuccessMsg('Phone number verified and added to your account!');
            setFlowState('idle');
            setPhoneInput('');
            setOtpDigits(['', '', '', '', '', '']);
            setTimeout(() => setSuccessMsg(''), 5000);
        } catch (err: unknown) {
            const error = err as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'The code you entered is invalid or has expired.');
        } finally {
            setIsLoading(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // FLOW: Remove Phone
    // ─────────────────────────────────────────────────────────────────────────────

    const handleRemove = async () => {
        setError('');
        setIsLoading(true);
        try {
            await apiService.removePhone();
            updateProfile({ phoneNumber: '', isPhoneVerified: false });
            setFlowState('idle');
            setSuccessMsg('Phone number removed from your account.');
            setTimeout(() => setSuccessMsg(''), 5000);
        } catch (err: unknown) {
            const error = err as { friendly?: { message: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Failed to remove phone number.');
            setFlowState('idle');
        } finally {
            setIsLoading(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // OTP digit input handler
    // ─────────────────────────────────────────────────────────────────────────────

    const handleOtpKey = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
            otpRefs.current[index - 1]?.focus();
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        const digit = value.replace(/\D/g, '').slice(-1);
        const next = [...otpDigits];
        next[index] = digit;
        setOtpDigits(next);
        if (digit && index < 5) {
            otpRefs.current[index + 1]?.focus();
        }
        // Auto-verify when all 6 digits entered
        if (digit && index === 5 && next.every(d => d)) {
            setTimeout(() => handleVerify(), 100);
        }
    };

    const handleOtpPaste = (e: React.ClipboardEvent) => {
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (pasted.length === 6) {
            e.preventDefault();
            setOtpDigits(pasted.split(''));
            otpRefs.current[5]?.focus();
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────
    // RENDER
    // ─────────────────────────────────────────────────────────────────────────────

    const hasPhone = !!user?.phoneNumber;
    const verified = !!user?.isPhoneVerified;

    // ── Shared styles ──
    const glassCard = 'glass-element p-5 rounded-2xl';
    const labelCls = 'block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2';
    const btnPrimary = 'w-full bg-gradient-brown text-white px-4 py-3 rounded-xl font-medium hover:opacity-90 active:scale-[.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm';
    const btnGhost = 'w-full border border-brown-300 dark:border-brown-600 text-brown-700 dark:text-brown-300 px-4 py-3 rounded-xl font-medium hover:bg-brown-50 dark:hover:bg-brown-700/60 transition-all text-sm';

    return (
        <div className={glassCard}>
            {/* Section header */}
            <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <span>📱</span>
                {t('settings.phoneNumber') || 'Phone Number'}
            </h5>

            {/* ── Error banner ── */}
            {error && (
                <div className="mb-4 flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-sm text-red-700 dark:text-red-300">
                    <Icon name="no-symbol" className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* ── Success flash ── */}
            {successMsg && (
                <div className="mb-4 flex items-start gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3 text-sm text-green-700 dark:text-green-300">
                    <Icon name="check" className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{successMsg}</span>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* STATE: idle                                                        */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {flowState === 'idle' && (
                <div className="space-y-3">
                    {hasPhone ? (
                        // Existing phone display
                        <div className="flex items-center justify-between py-2">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-brown-100 dark:bg-brown-700 flex items-center justify-center flex-shrink-0">
                                    <Icon name="phone" className="h-5 w-5 text-brown-500 dark:text-brown-400" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-brown-900 dark:text-brown-100">
                                        {maskPhone(user.phoneNumber!)}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        {verified ? (
                                            <span className="inline-flex items-center gap-1 text-xs text-green-600 dark:text-green-400 font-medium">
                                                <Icon name="shield" className="h-3.5 w-3.5" />
                                                {t('settings.verified') || 'Verified'}
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-medium">
                                                <Icon name="no-symbol" className="h-3.5 w-3.5" />
                                                {t('settings.notVerified') || 'Not verified'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => { setError(''); setFlowState('enter-phone'); }}
                                    className="text-xs px-3 py-1.5 rounded-lg border border-brown-300 dark:border-brown-600 text-brown-700 dark:text-brown-300 hover:bg-brown-50 dark:hover:bg-brown-700 transition-colors font-medium"
                                >
                                    {t('common.change') || 'Change'}
                                </button>
                                <button
                                    onClick={() => { setError(''); setFlowState('remove-confirm'); }}
                                    className="text-xs px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
                                >
                                    {t('common.remove') || 'Remove'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        // No phone — CTA
                        <div className="flex items-center justify-between py-2">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-brown-100 dark:bg-brown-700 flex items-center justify-center flex-shrink-0">
                                    <Icon name="phone" className="h-5 w-5 text-brown-400 dark:text-brown-500" />
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-brown-500 dark:text-brown-400">
                                        {t('settings.noPhone') || 'Phone number not added'}
                                    </p>
                                    <p className="text-xs text-brown-400 dark:text-brown-500 mt-0.5">
                                        {t('settings.noPhoneDesc') || 'Add a phone number to improve account security'}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => { setError(''); setFlowState('enter-phone'); }}
                                className="text-xs px-3 py-1.5 rounded-lg bg-brown-600 text-white hover:bg-brown-700 transition-colors font-medium flex-shrink-0"
                            >
                                {t('settings.addPhone') || 'Add phone'}
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* STATE: enter-phone                                                 */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {flowState === 'enter-phone' && (
                <div className="space-y-4">
                    <p className="text-sm text-brown-600 dark:text-brown-400">
                        {t('settings.enterPhonePrompt') || "Enter your phone number. We'll send a verification code to your email."}
                    </p>

                    <div>
                        <label className={labelCls}>{t('settings.phoneNumber') || 'Phone Number'}</label>
                        <div className="flex">
                            <CountryCodeDropdown
                                className="rounded-l-xl rounded-r-none border-r-0"
                                selectedCountry={selectedCountry}
                                onSelect={(c) => setSelectedCountry(c)}
                            />
                            <input
                                type="tel"
                                value={phoneInput}
                                onChange={e => setPhoneInput(e.target.value.replace(/[^\d\s-]/g, ''))}
                                onKeyDown={e => e.key === 'Enter' && handleRequestOTP()}
                                placeholder={selectedCountry.placeholder || '91234567'}
                                className={`flex-1 px-4 py-3 border border-brown-300 dark:border-brown-600 rounded-r-xl bg-white dark:bg-brown-700 text-brown-900 dark:text-brown-100 text-sm focus:ring-2 focus:ring-brown-500/30 focus:border-brown-500 focus:outline-none transition-colors border-l-0`}
                                autoFocus
                            />
                        </div>
                        <p className="text-xs text-brown-400 dark:text-brown-500 mt-1.5">
                            {t('settings.phoneFull') || 'Full number'}: <span className="font-mono">{fullPhone}</span>
                        </p>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={handleRequestOTP}
                            disabled={!isPhoneValid() || isLoading}
                            className={btnPrimary}
                        >
                            {isLoading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                    </svg>
                                    {t('common.sending') || 'Sending…'}
                                </span>
                            ) : (t('settings.sendCode') || 'Send Code')}
                        </button>
                        <button
                            onClick={() => { setFlowState('idle'); setError(''); setPhoneInput(''); }}
                            className={btnGhost}
                        >
                            {t('common.cancel') || 'Cancel'}
                        </button>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* STATE: verify-otp                                                  */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {flowState === 'verify-otp' && (
                <div className="space-y-5">
                    {/* Info banner */}
                    <div className="bg-brown-50 dark:bg-brown-800/60 rounded-xl px-4 py-3 text-sm text-brown-600 dark:text-brown-400">
                        <p>
                            {t('settings.otpSentTo') || 'Verification code sent to'}{' '}
                            <span className="font-semibold text-brown-800 dark:text-brown-200">{sentToEmail || user?.email}</span>
                        </p>
                        <p className="text-xs mt-0.5 text-brown-400 dark:text-brown-500">
                            {t('settings.checkSpam') || 'Check your spam folder if you don\'t see it.'}
                        </p>
                    </div>

                    {/* 6-digit OTP boxes */}
                    <div>
                        <label className={labelCls}>{t('settings.verificationCode') || 'Verification Code'}</label>
                        <div className="flex gap-2 justify-between" onPaste={handleOtpPaste}>
                            {otpDigits.map((digit, i) => (
                                <input
                                    key={i}
                                    ref={el => { otpRefs.current[i] = el; }}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={digit}
                                    onChange={e => handleOtpChange(i, e.target.value)}
                                    onKeyDown={e => handleOtpKey(i, e)}
                                    className={`
                    flex-1 min-w-0 h-14 text-center text-xl font-bold rounded-xl border-2 transition-all outline-none
                    bg-white dark:bg-brown-700 text-brown-900 dark:text-brown-100
                    ${digit
                                            ? 'border-brown-500 dark:border-brown-400'
                                            : 'border-brown-200 dark:border-brown-600'}
                    focus:border-brown-600 dark:focus:border-brown-400 focus:ring-2 focus:ring-brown-500/20
                  `}
                                />
                            ))}
                        </div>
                    </div>

                    {/* Verify button */}
                    <button
                        onClick={handleVerify}
                        disabled={otp.length !== 6 || isLoading}
                        className={btnPrimary}
                    >
                        {isLoading ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                                </svg>
                                {t('common.verifying') || 'Verifying…'}
                            </span>
                        ) : (t('settings.verify') || 'Verify')}
                    </button>

                    {/* Resend + back row */}
                    <div className="flex items-center justify-between text-sm">
                        <button
                            onClick={handleResend}
                            disabled={cooldown > 0 || isLoading}
                            className={`
                text-brown-600 dark:text-brown-400 font-medium transition-colors
                ${cooldown > 0 ? 'opacity-40 cursor-not-allowed' : 'hover:text-brown-800 dark:hover:text-brown-200'}
              `}
                        >
                            {cooldown > 0
                                ? `${t('settings.resendIn') || 'Resend in'} ${cooldown}s`
                                : (t('settings.resendCode') || 'Resend Code')}
                        </button>
                        <button
                            onClick={() => { setFlowState('enter-phone'); setError(''); setOtpDigits(['', '', '', '', '', '']); }}
                            className="text-brown-400 dark:text-brown-500 hover:text-brown-600 dark:hover:text-brown-300 transition-colors"
                        >
                            {t('settings.changePhone') || 'Change number'}
                        </button>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* STATE: remove-confirm                                              */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {flowState === 'remove-confirm' && (
                <div className="space-y-4">
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-4">
                        <div className="flex items-center gap-3 mb-2">
                            <Icon name="no-symbol" className="h-5 w-5 text-red-500 flex-shrink-0" />
                            <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                                {t('settings.removePhoneTitle') || 'Remove phone number?'}
                            </p>
                        </div>
                        <p className="text-sm text-red-600 dark:text-red-400">
                            {t('settings.removePhoneDesc') || 'Your phone number will be unlinked from your account. You can add it again at any time.'}
                        </p>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={handleRemove}
                            disabled={isLoading}
                            className="flex-1 bg-red-600 hover:bg-red-700 active:scale-[.98] text-white px-4 py-3 rounded-xl font-medium transition-all disabled:opacity-50 text-sm"
                        >
                            {isLoading ? (t('common.removing') || 'Removing…') : (t('settings.removePhone') || 'Yes, remove')}
                        </button>
                        <button
                            onClick={() => { setFlowState('idle'); setError(''); }}
                            className={btnGhost}
                        >
                            {t('common.cancel') || 'Cancel'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PhoneSettings;
