import React from 'react';
import Icon from '../../../ui/Icon';
import type { Step1Data } from '../types';

interface StepUsernameProps {
  step1Data: Step1Data;
  setStep1Data: React.Dispatch<React.SetStateAction<Step1Data>>;
  loading: boolean;
  setError: (e: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isDark: boolean;
  t: (key: string) => string;
}

const StepUsername: React.FC<StepUsernameProps> = ({
  step1Data, setStep1Data, loading, setError, onSubmit, isDark, t,
}) => (
  <form onSubmit={onSubmit} className="space-y-6">
    <div>
      <label htmlFor="username" className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {t('auth.username')}
      </label>
      <div className="relative glass-form">
        <Icon
          name="user"
          className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
          style={{ color: isDark ? '#a18072' : '#374151' }}
        />
        <input
          id="username"
          type="text"
          value={step1Data.username}
          onChange={(e) => {
            setStep1Data(prev => ({ ...prev, username: e.target.value }));
            setError('');
          }}
          className="relative z-0 w-full pl-10 pr-4 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all"
          placeholder={t('auth.enterUsername') || 'Enter your username'}
          required
        />
      </div>
    </div>

    <button
      type="submit"
      disabled={loading || !step1Data.username.trim()}
      className="w-full bg-gradient-brown text-white py-3 rounded-lg font-semibold hover:opacity-90 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
    >
      {loading ? (
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
          {t('common.loading')}
        </div>
      ) : (
        t('common.next')
      )}
    </button>
  </form>
);

export default StepUsername;
