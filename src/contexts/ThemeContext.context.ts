import { createContext, useContext } from 'react';

export type Theme = 'app-light' | 'app-dark' | 'standard-light' | 'standard-dark' | 'rose-light' | 'auto';

export interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  isDark: boolean;
  currentTheme: 'app-light' | 'app-dark' | 'standard-light' | 'standard-dark' | 'rose-light';
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
