import React, { useState, useEffect } from 'react';
import { Theme, ThemeContext } from './ThemeContext.context';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('studynest_theme');
    return (saved as Theme) || 'auto';
  });

  const [isDark, setIsDark] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<'app-light' | 'app-dark' | 'standard-light' | 'standard-dark' | 'rose-light'>('app-light');

  useEffect(() => {
    const root = document.documentElement;
    
    const applyTheme = (selectedTheme: 'app-light' | 'app-dark' | 'standard-light' | 'standard-dark' | 'rose-light') => {
      // Remove all existing theme classes
      root.classList.remove('dark');
      root.classList.remove('theme-app-light', 'theme-app-dark', 'theme-standard-light', 'theme-standard-dark', 'theme-rose-light');
      
      // Apply the selected theme
      root.classList.add(`theme-${selectedTheme}`);
      
      // Set dark mode flag and current theme
      const isDarkTheme = selectedTheme === 'app-dark' || selectedTheme === 'standard-dark';
      setIsDark(isDarkTheme);
      setCurrentTheme(selectedTheme);
      
      // Add dark class for dark themes (for Tailwind compatibility)
      if (selectedTheme === 'app-dark' || selectedTheme === 'standard-dark') {
        root.classList.add('dark');
      }
    };

    if (theme === 'auto') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const autoTheme = mediaQuery.matches ? 'app-dark' : 'app-light';
      applyTheme(autoTheme);
      
      const handleChange = (e: MediaQueryListEvent) => {
        const newAutoTheme = e.matches ? 'app-dark' : 'app-light';
        applyTheme(newAutoTheme);
      };
      
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    } else {
      applyTheme(theme as 'app-light' | 'app-dark' | 'standard-light' | 'standard-dark' | 'rose-light');
    }
  }, [theme]);

  const handleSetTheme = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('studynest_theme', newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme: handleSetTheme, isDark, currentTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
