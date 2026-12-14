import { LOCALES, type Locale } from '../utils/i18n';
import { useI18n } from '../utils/i18nContext';

/**
 * Switcher bahasa ID | EN — segmented control ringkas di header.
 * Target sentuh 44px di mobile, sedikit lebih ramping di desktop;
 * segmen aktif emas di atas rel plum, fokus violet.
 */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('languageLabel')}
      className={`inline-flex shrink-0 items-center rounded-full border border-room-700 bg-rail p-[3px] ${className}`}
    >
      {LOCALES.map((option: Locale) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          aria-label={option === 'id' ? 'Bahasa Indonesia' : 'English'}
          onClick={() => setLocale(option)}
          className={`min-h-[44px] min-w-[44px] cursor-pointer rounded-full px-2.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 lg:min-h-[40px] lg:min-w-[40px] ${
            locale === option
              ? 'bg-amber-400 font-bold text-room-950'
              : 'text-room-400 hover:bg-room-800/70 hover:text-room-100'
          }`}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
