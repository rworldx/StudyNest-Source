import React from 'react';
import Icon from '../../../ui/Icon';
import { GLASS_INPUT_CLASS, GLASS_SELECT_CLASS, LABEL_CLASS } from '../types';

interface StepIdentityProps {
  data: { username: string; birthDay: string; birthMonth: string; birthYear: string; age: number | null };
  handleUsernameChange: (value: string) => void;
  usernameStatus: 'checking' | 'available' | 'taken' | '';
  usernameError: string;
  daysInMonth: number;
  setData: React.Dispatch<React.SetStateAction<import('../types').OnboardingData>>;
  t: (key: string) => string;
}

const StepIdentity: React.FC<StepIdentityProps> = ({
  data, handleUsernameChange, usernameStatus, usernameError, daysInMonth, setData, t,
}) => (
  <div className="space-y-6 animate-fadeIn">
    {/* Username */}
    <div>
      <label className={LABEL_CLASS}>
        {t('onboarding.username.label') || 'Username'} <span className="text-red-400">*</span>
      </label>
      <div className="relative">
        <input
          id="username"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={data.username}
          onChange={(e) => handleUsernameChange(e.target.value)}
          className={`${GLASS_INPUT_CLASS} pr-28
            ${usernameError ? 'ring-1 ring-red-500 focus:ring-red-500' : ''}
            ${usernameStatus === 'available' ? 'border-green-400/70 focus:ring-green-400/30' : ''}
            ${usernameStatus === 'taken' ? 'border-red-400/70 focus:ring-red-400/30' : ''}
          `}
          placeholder={t('onboarding.username.placeholder') || 'Choose a unique username'}
        />
        <div className="username-status absolute right-3 top-1/2 transform -translate-y-1/2 status-indicator z-10 pointer-events-none" aria-live="polite">
          {usernameStatus === 'checking' && (
            <div className="flex items-center gap-1">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brown-600" />
              <span className="status-label checking">{t('auth.checking') || 'Checking...'}</span>
            </div>
          )}
          {usernameStatus === 'available' && (
            <div className="flex items-center gap-1">
              <span className="status-badge green">
                <Icon name="check" className="h-3.5 w-3.5" />
              </span>
              <span className="status-label available">{t('auth.available') || 'Available'}</span>
            </div>
          )}
          {usernameStatus === 'taken' && (
            <div className="flex items-center gap-1">
              <span className="status-badge red">
                <Icon name="x" className="h-3.5 w-3.5" />
              </span>
              <span className="status-label taken">{t('auth.taken') || 'Taken'}</span>
            </div>
          )}
        </div>
      </div>
      {usernameError && <p className="text-red-500 dark:text-red-400 text-sm mt-1">{usernameError}</p>}
    </div>

    {/* Birth Date — 3 Dropdowns */}
    <div>
      <label className={LABEL_CLASS}>
        {t('onboarding.birthDate.label') || 'Birth Date'} <span className="text-red-400">*</span>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <select
          value={data.birthDay}
          onChange={e => setData(prev => ({ ...prev, birthDay: e.target.value }))}
          className={GLASS_SELECT_CLASS}
        >
          <option value="">{t('onboarding.birthDate.day') || 'Day'}</option>
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(d => (
            <option key={d} value={String(d)}>{d}</option>
          ))}
        </select>

        <select
          value={data.birthMonth}
          onChange={e => setData(prev => ({ ...prev, birthMonth: e.target.value }))}
          className={GLASS_SELECT_CLASS}
        >
          <option value="">{t('onboarding.birthDate.month') || 'Month'}</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
            <option key={m} value={String(m)}>{t(`onboarding.month.${m}`) || new Date(2000, m - 1).toLocaleString('en', { month: 'long' })}</option>
          ))}
        </select>

        <select
          value={data.birthYear}
          onChange={e => setData(prev => ({ ...prev, birthYear: e.target.value }))}
          className={GLASS_SELECT_CLASS}
        >
          <option value="">{t('onboarding.birthDate.year') || 'Year'}</option>
          {Array.from({ length: 80 }, (_, i) => new Date().getFullYear() - 7 - i).map(y => (
            <option key={y} value={String(y)}>{y}</option>
          ))}
        </select>
      </div>

      {data.age !== null && data.age > 0 && (
        <div className="flex items-center gap-2 mt-2.5 pl-1">
          <span className="inline-flex items-center gap-1 px-3 py-1 text-[12px] font-semibold rounded-full bg-brown-100/80 dark:bg-brown-800/40 text-brown-700 dark:text-brown-300 backdrop-blur-sm">
            🎂 {data.age} {t('onboarding.yearsOld') || 'years old'}
          </span>
        </div>
      )}
      <p className="text-[12px] text-brown-400/80 dark:text-brown-500 mt-1.5 pl-1">{t('onboarding.birthDateSubtitle') || 'Helps us provide age-appropriate content'}</p>
    </div>
  </div>
);

export default StepIdentity;
