import {
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../utils/i18nContext';
import { useFocusTrap } from './useFocusTrap';

interface ApiKeyBarProps {
  apiKey: string;
  onApiKeyChange: (value: string) => void;
  onClearApiKey: () => void;
}

/**
 * Status API key ringkas di header Ruang Rekaman. Tanpa key tombolnya
 * mencolok (emas) supaya langkah pertama pengguna baru jelas; dengan key
 * ia menyusut jadi status "siap". Detail BYOK — input, show/hide, hapus,
 * tautan ambil key, catatan privasi — hidup di popover di bawahnya.
 */
export function ApiKeyBar({
  apiKey,
  onApiKeyChange,
  onClearApiKey,
}: ApiKeyBarProps) {
  const { t } = useI18n();
  const [showKey, setShowKey] = useState(false);
  const [open, setOpen] = useState(false);
  const hasKey = apiKey.trim().length > 0;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const closePanel = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  // Popover modal: Tab berputar di dalam, Escape menutup dan fokus
  // kembali ke tombol status (useFocusTrap); klik di luar tetap menutup.
  useFocusTrap(open, panelRef, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="api-key-panel"
        className={
          hasKey
            ? 'inline-flex items-center gap-1.5 sm:gap-2 min-h-11 px-3 sm:px-3.5 max-w-full rounded-full text-xs font-medium text-room-200 bg-room-900 hover:bg-room-800 border border-room-700/80 transition-colors max-w-full whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300'
            : 'inline-flex items-center gap-1.5 sm:gap-2 min-h-11 px-3 sm:px-4 max-w-full rounded-full text-xs font-semibold text-room-950 bg-amber-400 hover:bg-amber-300 border border-amber-300 transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-room-950'
        }
      >
        {hasKey ? (
          <span
            className="w-2 h-2 rounded-full bg-violet-300 ring-4 ring-violet-300/20 shrink-0"
            aria-hidden="true"
          />
        ) : (
          <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{hasKey ? t('apiKeyReady') : t('apiKeyAdd')}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={panelRef}
          id="api-key-panel"
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-label={t('apiKeyPanelTitle')}
          // Mobile: panel dipaku ke viewport, bukan ke tombol status.
          // Tombolnya masih jauh dari tepi kanan (bahasa + bantuan ada di
          // sebelahnya), jadi absolute right-0 selebar 360px dulu jebol
          // keluar sisi kiri layar HP. Mulai sm ruangnya cukup dan panel
          // kembali jadi popover sejajar tombol seperti semula.
          className="fixed inset-x-3 top-[72px] z-50 max-h-[calc(100dvh-84px)] overflow-y-auto rounded-2xl border border-room-700/80 bg-room-900 p-4 shadow-2xl shadow-black/60 sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[360px] sm:max-h-none sm:overflow-visible"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-amber-400/15 border border-amber-400/40 shrink-0">
                <KeyRound
                  className="w-4 h-4 text-amber-300"
                  aria-hidden="true"
                />
              </span>
              <h2 className="text-sm font-semibold text-room-50 tracking-tight">
                {t('apiKeyPanelTitle')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => closePanel(true)}
              aria-label={t('closePanel')}
              className="inline-flex items-center justify-center min-h-11 min-w-11 -mt-1.5 -mr-1.5 text-room-400 hover:text-room-100 hover:bg-room-800 rounded-full transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-1 bg-room-950 border border-room-700/80 focus-within:border-violet-300 focus-within:ring-2 focus-within:ring-violet-300/30 rounded-xl pl-3 pr-1 min-h-12 transition-colors">
            <label htmlFor="gemini-api-key-input" className="sr-only">
              {t('apiKeySrLabel')}
            </label>
            <input
              ref={inputRef}
              data-autofocus
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => onApiKeyChange(e.target.value)}
              placeholder={t('apiKeyPlaceholder')}
              autoComplete="off"
              spellCheck={false}
              className="w-full min-w-0 bg-transparent text-xs font-mono text-room-100 placeholder:text-room-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? t('hideApiKey') : t('showApiKey')}
              className="inline-flex items-center justify-center min-h-11 min-w-11 text-room-400 hover:text-room-100 transition-colors rounded-full shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              {showKey ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="mt-3 flex items-stretch gap-2">
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-11 px-3 text-xs font-semibold text-violet-200 hover:text-violet-100 bg-violet-400/15 hover:bg-violet-400/25 border border-violet-300/40 rounded-xl transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              {t('getApiKey')}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClearApiKey}
              disabled={!hasKey}
              className="inline-flex items-center justify-center gap-1 min-h-11 px-3 text-xs font-medium text-room-300 hover:text-rose-300 disabled:text-room-600 disabled:cursor-not-allowed bg-room-950/60 hover:bg-room-800 disabled:bg-room-950/30 border border-room-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              {t('clearKey')}
            </button>
          </div>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-room-400">
            <Lock
              className="w-3 h-3 text-room-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{t('apiKeyNote')}</span>
          </p>
        </div>
      )}
    </div>
  );
}
