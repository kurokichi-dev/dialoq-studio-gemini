import { Save, Trash2, UserRound, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useI18n } from '../utils/i18nContext';
import {
  createPreset,
  getBuiltinPresets,
  loadCustomPresets,
  saveCustomPresets,
  type CharacterPreset,
} from '../utils/presets';
import type { SpeakerConfig } from '../utils/transcriptParser';
import { useFocusTrap } from './useFocusTrap';

interface PresetDialogProps {
  config: SpeakerConfig;
  onApply: (preset: CharacterPreset) => void;
  onClose: () => void;
}

/**
 * Preset karakter untuk satu pemeran: daftar bawaan + simpanan sendiri,
 * simpan voice+style saat ini sebagai preset bernama. Modal terpisah
 * supaya rail Pemeran tetap ramping; preset tidak menyentuh naskah.
 */
export function PresetDialog({ config, onApply, onClose }: PresetDialogProps) {
  const { t, locale } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(true, panelRef, onClose);
  const [custom, setCustom] = useState<CharacterPreset[]>(() => loadCustomPresets());
  const [name, setName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const builtin = useMemo(() => getBuiltinPresets(locale), [locale]);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNotice(t('presetNameRequired'));
      return;
    }
    const next = [...custom, createPreset(trimmed, config.voiceName, config.defaultStyle)];
    setCustom(next);
    saveCustomPresets(next);
    setName('');
    setNotice(t('presetSaved', { name: trimmed }));
  };

  const handleDelete = (id: string) => {
    const next = custom.filter((preset) => preset.id !== id);
    setCustom(next);
    saveCustomPresets(next);
  };

  const row = (preset: CharacterPreset) => (
    <li
      key={preset.id}
      className="flex items-center gap-2 rounded-xl border border-room-800 bg-room-900/70 px-3.5 py-2.5"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-room-100">{preset.name}</p>
        <p className="mt-0.5 truncate text-xs text-room-400">
          <span className="font-mono text-room-300">{preset.voiceName}</span>
          {preset.style ? ` · ${preset.style}` : ''}
        </p>
      </div>
      {!preset.builtin && (
        <button
          type="button"
          onClick={() => handleDelete(preset.id)}
          aria-label={t('presetDeleteAria', { name: preset.name })}
          className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-room-400 transition-colors hover:bg-room-800 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          onApply(preset);
          onClose();
        }}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-violet-300 px-3.5 text-xs font-bold text-room-950 transition-colors hover:bg-violet-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
      >
        {t('presetApply')}
      </button>
    </li>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-room-950/75" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('presetTitle', { speaker: config.speaker })}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-2xl border border-room-700 bg-rail shadow-2xl shadow-black/60"
      >
        <div className="flex shrink-0 items-start gap-3 border-b border-room-800 px-5 py-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-300/40 bg-violet-400/15">
            <UserRound className="h-4 w-4 text-violet-300" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold tracking-tight text-room-50">
              {t('presetTitle', { speaker: config.speaker })}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-room-400">{t('presetDesc')}</p>
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            aria-label={t('closePanel')}
            className="-mr-2 -mt-1 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-room-400 transition-colors hover:bg-room-800 hover:text-room-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <section aria-label={t('presetBuiltin')}>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-room-500">
              {t('presetBuiltin')}
            </h3>
            <ul className="mt-2.5 space-y-2">{builtin.map(row)}</ul>
          </section>

          <section aria-label={t('presetCustom')}>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-room-500">
              {t('presetCustom')}
            </h3>
            {custom.length > 0 ? (
              <ul className="mt-2.5 space-y-2">{custom.map(row)}</ul>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-room-500">{t('presetEmptyCustom')}</p>
            )}
          </section>

          <div className="space-y-2.5 border-t border-room-800 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-room-100">{t('presetSaveTitle')}</h3>
              <span className="font-mono text-[11px] text-room-500">
                {t('presetCurrent', { voice: config.voiceName })}
              </span>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
              placeholder={t('presetNamePlaceholder')}
              aria-label={t('presetNamePlaceholder')}
              className="min-h-11 w-full min-w-0 rounded-xl border border-room-700/80 bg-room-950 px-3.5 py-2 text-sm text-room-100 placeholder:text-room-500 transition-colors focus:border-violet-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            />
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-room-700 bg-room-800 px-4 text-xs font-semibold text-room-100 transition-colors hover:bg-room-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {t('presetSave')}
            </button>
            {notice && (
              <p role="status" className="rounded-xl border border-room-800 bg-room-900 px-3.5 py-3 text-xs leading-relaxed text-room-300">
                {notice}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
