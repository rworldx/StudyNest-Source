import React from 'react';
import Icon from '../../ui/Icon';
import { countries } from '../../../data/countries';
import { User } from '../../../types';

interface LanguageRegionTabProps {
  user: User | null;
  language: 'en' | 'ar';
  setLanguage: (lang: 'en' | 'ar') => void;
  updateProfile: (profileData: Partial<User>) => Promise<unknown>;
  t: (key: string) => string;
}

const LanguageRegionTab: React.FC<LanguageRegionTabProps> = ({ user, language, setLanguage, updateProfile, t }) => {
  const languages: { code: 'en' | 'ar'; name: string; nativeName: string; flag: string }[] = [
    { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸' },
    { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇴🇲' },
  ];

  const Section = ({ title, emoji, children }: { title: string; emoji: string; children: React.ReactNode }) => (
    <div className="glass-element p-5">
      <h5 className="text-sm font-semibold text-brown-500 dark:text-brown-400 uppercase tracking-wider mb-3 flex items-center gap-2">
        <span>{emoji}</span>{title}
      </h5>
      {children}
    </div>
  );

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <Section title={t('settings.displayLanguage') || "Display Language"} emoji="🌐">
        <div className="space-y-2">
          {languages.map((lang) => (
            <button
              key={lang.code}
              onClick={() => setLanguage(lang.code)}
              className={`w-full p-3 rounded-xl border-2 transition-all text-left flex items-center justify-between ${language === lang.code
                ? 'border-brown-500 bg-brown-50 dark:bg-brown-800/60'
                : 'border-brown-100 dark:border-brown-700 hover:border-brown-300 dark:hover:border-brown-500'
                }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{lang.flag}</span>
                <div>
                  <p className={`text-sm font-medium ${language === lang.code ? 'text-brown-900 dark:text-brown-100' : 'text-brown-700 dark:text-brown-300'}`}>{lang.name}</p>
                  <p className="text-xs text-brown-500 dark:text-brown-400">{lang.nativeName}</p>
                </div>
              </div>
              {language === lang.code && (
                <span className="h-4 w-4 rounded-full bg-brown-600 flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('settings.region') || "Region"} emoji="📍">
        <p className="text-xs text-brown-500 dark:text-brown-400 mb-3">{t('settings.regionDesc') || 'Your region is synced with your profile country'}</p>
        <div className="relative">
          <select
            value={user?.country || (typeof user?.location === 'object' ? user?.location?.country : '') || ''}
            onChange={(e) => updateProfile({ country: e.target.value, location: typeof user?.location === 'object' ? { ...user?.location, country: e.target.value } : { country: e.target.value, city: '' } })}
            className="w-full px-4 py-2.5 pr-10 border border-brown-200 dark:border-brown-600 rounded-xl bg-white dark:bg-brown-800 text-sm text-brown-900 dark:text-brown-100 focus:border-brown-500 focus:ring-2 focus:ring-brown-500/20 appearance-none cursor-pointer"
          >
            <option value="">{t('settings.selectRegion') || 'Select region'}</option>
            {countries.map((country) => (
              <option key={country.code} value={country.name}>{country.flag} {country.name}</option>
            ))}
          </select>
          <Icon name="chevron-right" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 h-4 w-4 text-brown-400" />
        </div>
      </Section>
    </div>
  );
};

export default LanguageRegionTab;
