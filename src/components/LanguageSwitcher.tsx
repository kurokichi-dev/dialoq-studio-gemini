import { LOCALES, type Locale } from '../utils/i18n';
import { useI18n } from '../utils/i18nContext';

/**
 * Switcher bahasa ID | EN — segmented control ringkas di header.
 * Kedua segmen min 44px (tinggi & lebar) supaya nyaman disentuh di mobile.
 */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('languageLabel')}
      className={`inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 p-0.5 shrink-0 ${className}`}
    >
      {LOCALES.map((option: Locale) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          aria-label={option === 'id' ? 'Bahasa Indonesia' : 'English'}
          onClick={() => setLocale(option)}
          className={`min-h-[44px] min-w-[44px] px-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            locale === option
              ? 'bg-slate-700 text-slate-100'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
