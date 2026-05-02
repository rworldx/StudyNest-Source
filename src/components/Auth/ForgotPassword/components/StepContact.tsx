import React from 'react';
import Icon from '../../../ui/Icon';
import CountryCodeDropdown from '../../../common/CountryCodeDropdown';
import type { UserHints } from '../../../../services/api';
import type { Step1Data } from '../types';

interface StepContactProps {
  step1Data: Step1Data;
  setStep1Data: React.Dispatch<React.SetStateAction<Step1Data>>;
  userHints: UserHints;
  contactValidation: { isValid: boolean; message: string } | null;
  loading: boolean;
  onContactChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
  isDark: boolean;
  t: (key: string) => string;
}

const StepContact: React.FC<StepContactProps> = ({
  step1Data, setStep1Data, userHints, contactValidation,
  loading, onContactChange, onSubmit, onBack, isDark, t,
}) => (
  <form onSubmit={onSubmit} className="space-y-6">
    {/* Contact Type Selector */}
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => setStep1Data(prev => ({ ...prev, contactType: 'email', contact: '' }))}
        disabled={!userHints.hasEmail}
        className={`p-3 rounded-lg border-2 transition-all ${step1Data.contactType === 'email'
          ? 'border-brown-500 bg-brown-50 dark:bg-brown-800/50 text-brown-700 dark:text-brown-300'
          : 'border-brown-200 dark:border-brown-700 text-brown-600 dark:text-brown-400 hover:border-brown-300 dark:hover:border-brown-600'
          } ${!userHints.hasEmail ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center justify-center space-x-2">
          <Icon name="envelope" className="h-5 w-5" />
          <span className="text-sm font-medium">{t('common.email')}</span>
        </div>
        {userHints.hasEmail && userHints.emailHint && (
          <p className="text-xs text-brown-500 dark:text-brown-400 mt-1">{userHints.emailHint}</p>
        )}
      </button>

      <button
        type="button"
        onClick={() => setStep1Data(prev => ({ ...prev, contactType: 'phone', contact: '' }))}
        disabled={!userHints.hasPhone}
        className={`p-3 rounded-lg border-2 transition-all ${step1Data.contactType === 'phone'
          ? 'border-brown-500 bg-brown-50 dark:bg-brown-800/50 text-brown-700 dark:text-brown-300'
          : 'border-brown-200 dark:border-brown-700 text-brown-600 dark:text-brown-400 hover:border-brown-300 dark:hover:border-brown-600'
          } ${!userHints.hasPhone ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center justify-center space-x-2">
          <Icon name="phone" className="h-5 w-5" />
          <span className="text-sm font-medium">{t('common.phone')}</span>
        </div>
        {userHints.hasPhone && userHints.phoneHint && (
          <p className="text-xs text-brown-500 dark:text-brown-400 mt-1">{userHints.phoneHint}</p>
        )}
      </button>
    </div>

    {/* Contact Input */}
    <div>
      <label className="block text-sm font-medium text-brown-700 dark:text-brown-300 mb-2">
        {step1Data.contactType === 'email' ? t('auth.emailAddress') : t('auth.phoneNumber')}
      </label>

      {step1Data.contactType === 'phone' ? (
        <div className="flex space-x-2">
          <div className="w-32">
            <CountryCodeDropdown
              selectedCountry={step1Data.selectedCountry}
              onSelect={(country) => setStep1Data(prev => ({ ...prev, selectedCountry: country }))}
              className="glass-input rounded-lg"
            />
          </div>
          <div className="flex-1 relative glass-form">
            <Icon
              name="phone"
              className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
              style={{ color: isDark ? '#a18072' : '#374151' }}
            />
            <input
              type="tel"
              value={step1Data.contact}
              onChange={(e) => onContactChange(e.target.value)}
              className={`relative z-0 w-full pl-10 pr-4 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all ${contactValidation && !contactValidation.isValid ? 'border-red-300 focus:border-red-500 focus:ring-red-500' :
                contactValidation && contactValidation.isValid ? 'border-green-300 focus:border-green-500 focus:ring-green-500' : ''
                }`}
              placeholder={t('auth.enterPhoneNumber') || 'Enter phone number'}
              required
            />
          </div>
        </div>
      ) : (
        <div className="relative glass-form">
          <Icon
            name="envelope"
            className="auth-field-icon absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 z-10"
            style={{ color: isDark ? '#a18072' : '#374151' }}
          />
          <input
            type="email"
            value={step1Data.contact}
            onChange={(e) => onContactChange(e.target.value)}
            className={`relative z-0 w-full pl-10 pr-4 py-3 glass-input rounded-lg focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all ${contactValidation && !contactValidation.isValid ? 'border-red-300 focus:border-red-500 focus:ring-red-500' :
              contactValidation && contactValidation.isValid ? 'border-green-300 focus:border-green-500 focus:ring-green-500' : ''
              }`}
            placeholder={t('auth.enterEmailAddress') || 'Enter email address'}
            required
          />
        </div>
      )}

      {/* Contact validation feedback */}
      {contactValidation && (
        <div className={`mt-2 text-sm ${contactValidation.isValid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
          <div className="flex items-center">
            <Icon
              name={contactValidation.isValid ? 'check' : 'x'}
              className={`h-4 w-4 mr-2 ${contactValidation.isValid ? 'text-green-500' : 'text-red-500'}`}
            />
            {contactValidation.message}
          </div>
        </div>
      )}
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
        disabled={loading || !step1Data.contact.trim() || !contactValidation?.isValid}
        className="flex-1 bg-gradient-brown text-white py-3 rounded-lg font-semibold hover:opacity-90 transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
      >
        {loading ? (
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
            {t('auth.sendingCode') || 'Sending...'}
          </div>
        ) : (
          t('auth.sendCode')
        )}
      </button>
    </div>
  </form>
);

export default StepContact;
