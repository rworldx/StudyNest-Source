import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { apiService } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';
import Icon from '../ui/Icon';

const DOBSettings: React.FC = () => {
    const { user, updateProfile } = useAuth();
    const { t } = useLanguage();

    const [day, setDay] = useState<number | ''>('');
    const [month, setMonth] = useState<number | ''>('');
    const [year, setYear] = useState<number | ''>('');

    const [error, setError] = useState<string>('');
    const [successMsg, setSuccessMsg] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);

    // Initialize from user profile on mount
    useEffect(() => {
        if (user?.dateOfBirth) {
            const date = new Date(user.dateOfBirth);
            setDay(date.getDate());
            setMonth(date.getMonth() + 1); // JS months are 0-indexed
            setYear(date.getFullYear());
        }
    }, [user?.dateOfBirth]);

    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 100;
    const maxYear = currentYear - 13; // Minimum age required by backend

    const years = useMemo(() => {
        const y = [];
        for (let i = maxYear; i >= minYear; i--) {
            y.push(i);
        }
        return y;
    }, [maxYear, minYear]);

    const months = useMemo(() => {
        return [
            { value: 1, label: t('onboarding.month.1') || 'January' },
            { value: 2, label: t('onboarding.month.2') || 'February' },
            { value: 3, label: t('onboarding.month.3') || 'March' },
            { value: 4, label: t('onboarding.month.4') || 'April' },
            { value: 5, label: t('onboarding.month.5') || 'May' },
            { value: 6, label: t('onboarding.month.6') || 'June' },
            { value: 7, label: t('onboarding.month.7') || 'July' },
            { value: 8, label: t('onboarding.month.8') || 'August' },
            { value: 9, label: t('onboarding.month.9') || 'September' },
            { value: 10, label: t('onboarding.month.10') || 'October' },
            { value: 11, label: t('onboarding.month.11') || 'November' },
            { value: 12, label: t('onboarding.month.12') || 'December' },
        ];
    }, [t]);

    const daysInMonth = useMemo(() => {
        if (!month || !year) return 31; // Default to 31 if missing
        return new Date(year, month, 0).getDate();
    }, [month, year]);

    const days = useMemo(() => {
        const d = [];
        for (let i = 1; i <= daysInMonth; i++) {
            d.push(i);
        }
        return d;
    }, [daysInMonth]);

    // Ensure selected day remains valid if month/year changes
    useEffect(() => {
        if (day !== '' && day > daysInMonth) {
            setDay(daysInMonth);
        }
    }, [daysInMonth, day]);

    const age = useMemo(() => {
        if (!day || !month || !year) return null;
        const today = new Date();
        const birthDate = new Date(year, month - 1, day);
        let calculatedAge = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            calculatedAge--;
        }
        return calculatedAge;
    }, [day, month, year]);

    const handleSave = async () => {
        setError('');
        setSuccessMsg('');

        if (!day || !month || !year) {
            setError(t('common.error') || 'Please select a valid date of birth.');
            return;
        }

        if (age !== null && age < 13) {
            setError(t('settings.errorMinAge') || 'You must be at least 13 years old.');
            return;
        }

        setIsLoading(true);
        try {
            // Create a local date without time zone shifting issues
            const dobDate = new Date(Date.UTC(year, month - 1, day));
            const dobString = dobDate.toISOString();

            await apiService.updateProfile({ dateOfBirth: dobString });
            updateProfile({ dateOfBirth: dobString });

            setSuccessMsg(t('common.success') || 'Birth date updated successfully.');
            setTimeout(() => setSuccessMsg(''), 5000);
        } catch (err: unknown) {
            const error = err as { friendly?: { message?: string }; message?: string };
            setError(error.friendly?.message || error.message || 'Failed to update date of birth.');
        } finally {
            setIsLoading(false);
        }
    };

    // Shared UI classes
    const glassCard = 'glass-element p-5 rounded-2xl';
    const selectCls = 'w-full bg-white/50 dark:bg-brown-900/50 border border-brown-200 dark:border-brown-700 text-brown-900 dark:text-brown-100 rounded-xl px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-brown-500 text-sm disabled:opacity-50 transition-colors cursor-pointer';
    const btnPrimary = 'px-4 py-2 bg-gradient-brown text-white rounded-xl font-medium hover:opacity-90 active:scale-[.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm';

    return (
        <div className={glassCard}>
            <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                <span>📅</span>
                {t('settings.dobTitle') || 'Date of Birth'}
            </h5>

            {error && (
                <div className="mb-4 flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-sm text-red-700 dark:text-red-300">
                    <Icon name="no-symbol" className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {successMsg && (
                <div className="mb-4 flex items-start gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3 text-sm text-green-700 dark:text-green-300">
                    <Icon name="check" className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>{successMsg}</span>
                </div>
            )}

            <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                    <div className="relative">
                        <select
                            value={day}
                            onChange={(e) => setDay(Number(e.target.value))}
                            className={selectCls}
                            disabled={isLoading}
                        >
                            <option value="" disabled>{t('onboarding.day') || 'Day'}</option>
                            {days.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                        <Icon name="chevron-down" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brown-400 pointer-events-none" />
                    </div>

                    <div className="relative">
                        <select
                            value={month}
                            onChange={(e) => setMonth(Number(e.target.value))}
                            className={selectCls}
                            disabled={isLoading}
                        >
                            <option value="" disabled>{t('onboarding.month') || 'Month'}</option>
                            {months.map(m => (
                                <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                        </select>
                        <Icon name="chevron-down" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brown-400 pointer-events-none" />
                    </div>

                    <div className="relative">
                        <select
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                            className={selectCls}
                            disabled={isLoading}
                        >
                            <option value="" disabled>{t('onboarding.year') || 'Year'}</option>
                            {years.map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                        <Icon name="chevron-down" className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brown-400 pointer-events-none" />
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4">
                    <div className="space-y-1">
                        {age !== null && (
                            <p className="font-semibold text-brown-900 dark:text-brown-100 flex items-center gap-1.5">
                                {(t('settings.ageLabel') || 'Age: {age} years').replace('{age}', age.toString())}
                            </p>
                        )}
                        <p className="flex items-center gap-1.5 text-xs text-brown-500 dark:text-brown-400">
                            <Icon name="lock" className="h-3 w-3" />
                            {t('settings.dobHelperLong') || 'This information helps us provide accurate age-based features and matching.'}
                        </p>
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={isLoading || !day || !month || !year}
                        className={btnPrimary + ' shrink-0 sm:w-auto mt-2 sm:mt-0'}
                    >
                        {isLoading ? (t('common.saving') || 'Saving...') : (t('settings.saveChanges') || 'Save Changes')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DOBSettings;
