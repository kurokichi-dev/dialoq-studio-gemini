import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  detectLocale,
  formatMessage,
  loadStoredLocale,
  saveStoredLocale,
  STRINGS,
  type Locale,
  type MessageKey,
} from './i18n';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/**
 * Bahasa awal: pilihan tersimpan di localStorage, kalau belum ada ikut
 * bahasa browser (id/ms -> Indonesia, lainnya -> Inggris). Ganti bahasa
 * langsung mengubah seluruh UI tanpa reload dan ikut mengubah atribut
 * lang pada <html>.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(
    () => loadStoredLocale() ?? detectLocale()
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale: (next) => {
        setLocaleState(next);
        saveStoredLocale(next);
      },
      t: (key, vars) => formatMessage(STRINGS[locale][key], vars),
    }),
    [locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside LocaleProvider');
  }
  return ctx;
}
