import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, Platform, useColorScheme as useRNColorScheme } from 'react-native';

import Colors from '@/constants/Colors';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'classdeck_theme_preference';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedScheme: ResolvedColorScheme;
  setPreference: (next: ThemePreference) => void;
  toggleQuickTheme: () => void;
}

const ThemePreferenceContext = createContext<ThemeContextValue | undefined>(undefined);

function isValidPreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function readWebSystemScheme(): ResolvedColorScheme {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.matchMedia) {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readNativeSystemScheme(): ResolvedColorScheme {
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const rnScheme = useRNColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [systemScheme, setSystemScheme] = useState<ResolvedColorScheme>(() =>
    Platform.OS === 'web'
      ? readWebSystemScheme()
      : rnScheme === 'dark'
        ? 'dark'
        : readNativeSystemScheme()
  );

  // Guard so a slow AsyncStorage hydration never overwrites a user choice made immediately on mount.
  const userChangedRef = useRef(false);

  // Load persisted theme preference on startup.
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        let stored: string | null = null;
        if (Platform.OS === 'web') {
          if (typeof window !== 'undefined' && window.localStorage) {
            stored = window.localStorage.getItem(THEME_STORAGE_KEY);
          }
        } else {
          stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        }

        if (active && !userChangedRef.current && isValidPreference(stored)) {
          setPreferenceState(stored);
        }
      } catch {
        // Fall back to 'system' when storage is unavailable.
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Track live OS / browser color scheme changes.
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.matchMedia) {
        return;
      }
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const apply = () => setSystemScheme(media.matches ? 'dark' : 'light');
      apply();

      if (typeof media.addEventListener === 'function') {
        media.addEventListener('change', apply);
        return () => media.removeEventListener('change', apply);
      }
      media.addListener(apply);
      return () => media.removeListener(apply);
    }

    setSystemScheme(rnScheme === 'dark' ? 'dark' : 'light');
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme === 'dark' ? 'dark' : 'light');
    });
    return () => subscription.remove();
  }, [rnScheme]);

  const resolvedScheme: ResolvedColorScheme =
    preference === 'system' ? systemScheme : preference;

  // Sync browser root color-scheme, body colors, and autofill CSS on web.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const palette = Colors[resolvedScheme];
    document.documentElement.style.colorScheme = resolvedScheme;
    document.documentElement.style.backgroundColor = palette.background;
    if (document.body) {
      document.body.style.backgroundColor = palette.background;
      document.body.style.color = palette.text;
    }

    const styleId = 'classdeck-web-autofill-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
      :root {
        color-scheme: ${resolvedScheme};
      }
      html, body {
        background-color: ${palette.background};
        color: ${palette.text};
      }
      input, textarea, select {
        color-scheme: ${resolvedScheme};
      }
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active,
      textarea:-webkit-autofill,
      textarea:-webkit-autofill:hover,
      textarea:-webkit-autofill:focus,
      select:-webkit-autofill {
        -webkit-box-shadow: 0 0 0 1000px ${palette.background} inset !important;
        box-shadow: 0 0 0 1000px ${palette.background} inset !important;
        background-color: ${palette.background} !important;
        -webkit-text-fill-color: ${palette.text} !important;
        color: ${palette.text} !important;
        caret-color: ${palette.text} !important;
        transition: background-color 5000s ease-in-out 0s;
      }
      input::placeholder,
      textarea::placeholder {
        color: ${palette.textMuted};
      }
    `;
  }, [resolvedScheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    userChangedRef.current = true;
    setPreferenceState(next);

    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        }
      } catch {
        // Ignore storage errors.
      }
      return;
    }

    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);

  const toggleQuickTheme = useCallback(() => {
    setPreference(resolvedScheme === 'dark' ? 'light' : 'dark');
  }, [resolvedScheme, setPreference]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedScheme,
      setPreference,
      toggleQuickTheme,
    }),
    [preference, resolvedScheme, setPreference, toggleQuickTheme]
  );

  return (
    <ThemePreferenceContext.Provider value={value}>
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useOptionalThemePreference(): ThemeContextValue | undefined {
  return useContext(ThemePreferenceContext);
}

export function useThemePreference(): ThemeContextValue {
  const ctx = useContext(ThemePreferenceContext);
  if (!ctx) {
    throw new Error('useThemePreference must be used within a ThemePreferenceProvider.');
  }
  return ctx;
}
