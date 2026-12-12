import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  restoreWorkspaceTheme: (mode?: ThemeMode) => void;
}

const THEME_STORAGE_KEY = 'scheduler_theme';
const ThemeContext = createContext<ThemeContextValue | null>(null);

function isTheme(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

function storedTheme(): ThemeMode | undefined {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

function systemTheme(): ThemeMode {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState(() => storedTheme() ?? systemTheme());
  const chosenHere = useRef(false);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => {
    chosenHere.current = true;
    // Write before navigation so the next page can apply the preference on first paint.
    try { localStorage.setItem(THEME_STORAGE_KEY, mode); }
    catch { /* The choice still applies to the current page. */ }
    setThemeState(mode);
  }, []);

  const restoreWorkspaceTheme = useCallback((mode?: ThemeMode) => {
    if (mode && !chosenHere.current && !storedTheme()) setTheme(mode);
  }, [setTheme]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY || event.storageArea !== localStorage) return;
      chosenHere.current = isTheme(event.newValue);
      setThemeState(isTheme(event.newValue) ? event.newValue : systemTheme());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <ThemeContext.Provider value={{
      theme, isDark: theme === 'dark', setTheme, restoreWorkspaceTheme,
      toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
