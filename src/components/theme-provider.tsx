'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setThemeState(isDark ? 'dark' : 'light');
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      window.localStorage.setItem('3t-theme', next);
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Cambiar tema claro u oscuro"
      title="Cambiar tema claro u oscuro"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#334155] transition-colors hover:border-[#134E2E] hover:text-[#134E2E] dark:border-[#334155] dark:bg-[#1C2530] dark:text-[#CBD5E1] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80] ${
        compact ? 'h-8 w-8 p-0' : 'px-3 py-2'
      }`}
    >
      <Moon className="h-3.5 w-3.5 dark:hidden" />
      <Sun className="hidden h-3.5 w-3.5 dark:inline" />
      {!compact && (
        <>
          <span className="dark:hidden">Oscuro</span>
          <span className="hidden dark:inline">Claro</span>
        </>
      )}
    </button>
  );
}
