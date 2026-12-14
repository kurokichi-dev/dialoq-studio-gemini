import { AudioLines, ExternalLink, FileText, KeyRound, Users, X } from 'lucide-react';
import { useRef } from 'react';
import { useI18n } from '../utils/i18nContext';
import { useFocusTrap } from './useFocusTrap';

/**
 * Panduan 4 langkah untuk pengguna baru — juga dibuka lagi kapan pun dari
 * tombol bantuan di header. Nomor langkah di sini urutan nyata, bukan
 * hiasan: key dulu, baru naskah, suara, lalu generate.
 */
export function OnboardingDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(true, panelRef, onClose);

  const steps = [
    { Icon: KeyRound, title: t('onboardingStep1Title'), desc: t('onboardingStep1Desc'), accent: 'bg-amber-400/15 border-amber-400/50 text-amber-300' },
    { Icon: FileText, title: t('onboardingStep2Title'), desc: t('onboardingStep2Desc'), accent: 'bg-violet-400/15 border-violet-300/50 text-violet-200' },
    { Icon: Users, title: t('onboardingStep3Title'), desc: t('onboardingStep3Desc'), accent: 'bg-cyan-300/10 border-cyan-300/50 text-cyan-200' },
    { Icon: AudioLines, title: t('onboardingStep4Title'), desc: t('onboardingStep4Desc'), accent: 'bg-amber-400/15 border-amber-400/50 text-amber-300' },
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-room-950/75" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('onboardingTitle')}
        tabIndex={-1}
        className="script-sheet relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-room-700 p-5 shadow-2xl shadow-black/60 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <img src="/logo.webp" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-violet-300/30" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold tracking-tight text-room-50">{t('onboardingTitle')}</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-room-400">{t('onboardingDesc')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closePanel')}
            className="-mr-1.5 -mt-1.5 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-room-400 transition-colors hover:bg-room-800 hover:text-room-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-1">
          {steps.map(({ Icon, title, desc, accent }, index) => (
            <li key={title} className="relative flex gap-3.5 pb-4 last:pb-0">
              {index < steps.length - 1 && (
                <span aria-hidden="true" className="absolute left-[21px] top-12 bottom-0 w-px bg-room-800" />
              )}
              <span className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border ${accent}`}>
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-0.5">
                <h3 className="text-sm font-semibold text-room-50">
                  <span className="mr-2 font-mono text-xs tabular-nums text-room-500">{index + 1}</span>
                  {title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-room-300">{desc}</p>
                {index === 0 && (
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-violet-200 underline underline-offset-4 hover:text-violet-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                  >
                    {t('getApiKey')}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>

        <button
          type="button"
          data-autofocus
          onClick={onClose}
          className="mt-6 inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-xl bg-amber-300 px-5 text-sm font-bold text-room-950 transition-colors hover:bg-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        >
          {t('onboardingStart')}
        </button>
      </div>
    </div>
  );
}
