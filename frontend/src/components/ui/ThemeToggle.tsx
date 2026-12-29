import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'mentorlog_theme';

interface ThemeContextValue {
    theme: ThemeMode;
    isDark: boolean;
    setTheme: (next: ThemeMode) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const applyThemeToDocument = (mode: ThemeMode) => {
    const isDark = mode === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#0B1220' : '#0F766E');
    }
};

const getInitialTheme = (): ThemeMode => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

    useEffect(() => {
        applyThemeToDocument(theme);
    }, [theme]);

    // Sync theme live across multiple open MentorLog browser tabs
    useEffect(() => {
        const handleStorage = (e: StorageEvent) => {
            if (e.key === THEME_STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
                setThemeState(e.newValue);
            }
        };
        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    const setTheme = useCallback((next: ThemeMode) => {
        localStorage.setItem(THEME_STORAGE_KEY, next);
        setThemeState(next);
        applyThemeToDocument(next);
    }, []);

    const toggleTheme = useCallback(() => {
        setThemeState((prev) => {
            const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
            localStorage.setItem(THEME_STORAGE_KEY, next);
            applyThemeToDocument(next);
            return next;
        });
    }, []);

    return (
        <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = (): ThemeContextValue => {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        return {
            theme: 'light',
            isDark: false,
            setTheme: () => undefined,
            toggleTheme: () => undefined,
        };
    }
    return ctx;
};

interface ThemeToggleProps {
    variant?: 'switch' | 'icon';
    showLabel?: boolean;
    className?: string;
}

/**
 * Universal Light / Dark Mode Switch usable across Landing, Auth, Admin, and Student portals.
 */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({
    variant = 'switch',
    showLabel = false,
    className = '',
}) => {
    const { isDark, toggleTheme } = useTheme();

    if (variant === 'icon') {
        return (
            <button
                type="button"
                onClick={toggleTheme}
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className={`ml-btn-press w-9 h-9 rounded-full border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0F766E] flex items-center justify-center transition-all cursor-pointer shrink-0 ${className}`}
            >
                {isDark ? (
                    <Sun className="w-4 h-4 text-amber-400 transition-transform duration-300 rotate-0" />
                ) : (
                    <Moon className="w-4 h-4 text-slate-600 transition-transform duration-300" />
                )}
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={toggleTheme}
            role="switch"
            aria-checked={isDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`theme-toggle-pill inline-flex items-center gap-2 p-1 rounded-full border transition-all cursor-pointer shrink-0 select-none ${
                isDark
                    ? 'bg-slate-800/95 border-slate-700 text-slate-200 hover:border-teal-500/60'
                    : 'bg-[#F6F8FB] border-slate-200/90 text-slate-700 hover:border-teal-300'
            } ${className}`}
        >
            <span
                className={`relative flex items-center justify-between w-12 h-6 rounded-full px-1 transition-colors ${
                    isDark ? 'bg-slate-900' : 'bg-slate-200/80'
                }`}
            >
                <Sun
                    className={`w-3.5 h-3.5 z-10 transition-colors ${
                        isDark ? 'text-slate-500' : 'text-amber-500'
                    }`}
                />
                <Moon
                    className={`w-3.5 h-3.5 z-10 transition-colors ${
                        isDark ? 'text-teal-300' : 'text-slate-400'
                    }`}
                />
                <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full shadow-xs transition-transform duration-200 ${
                        isDark ? 'translate-x-6 bg-[#0F766E]' : 'translate-x-0 bg-white'
                    }`}
                />
            </span>
            {showLabel && (
                <span className="pr-2 text-[11px] font-bold tracking-tight">
                    {isDark ? 'Dark' : 'Light'}
                </span>
            )}
        </button>
    );
};
