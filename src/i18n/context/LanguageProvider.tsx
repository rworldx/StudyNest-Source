import React, { useEffect, useState, ReactNode } from 'react';
import { translations } from '../index';
import { AppLanguage, LanguageContext } from './LanguageContext.context';

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('studynest_language') as AppLanguage | null;
    return saved || 'en';
  });

  const isRTL = language === 'ar';

  useEffect(() => {
    localStorage.setItem('studynest_language', language);
    document.documentElement.lang = language;
  }, [language]);

  const t = (key: string): string => {
    const dict = (translations[language] || translations['en']) as Record<string, string>;
    if (dict[key]) return dict[key];

    if (key.startsWith('subjects.')) {
      const lowerKey = key.toLowerCase();
      if (dict[lowerKey]) return dict[lowerKey];
      const parts = key.split('.');
      return parts[parts.length - 1];
    }

    if (key.includes('.')) {
      const parts = key.split('.');
      if (parts.length >= 3) {
        const [ns, ...rest] = parts;
        const camel = rest
          .map((part, idx) => (idx === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)))
          .join('');
        const flatKey = `${ns}.${camel}`;
        if (dict[flatKey]) return dict[flatKey];
      }
    }

    if (language !== 'en') {
      const enDict = translations.en as Record<string, string>;
      if (enDict[key]) return enDict[enDict[key] ? key : ''] || key;
      if (key.startsWith('subjects.')) {
        const lowerKey = key.toLowerCase();
        if (enDict[lowerKey]) return enDict[lowerKey];
      }
    }

    if (import.meta.env.DEV) {
      console.warn(`[i18n] Missing key: "${key}" for language "${language}"`);
    }

    return key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
};
