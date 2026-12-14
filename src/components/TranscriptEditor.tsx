import { Trash2, AlertTriangle } from 'lucide-react';
import type { RefObject } from 'react';
import { formatCount } from '../utils/i18n';
import { useI18n } from '../utils/i18nContext';
import { TRANSCRIPT_MAX_CHARS, VOCAL_TAGS } from '../utils/transcriptParser';

interface TranscriptEditorProps {
  transcript: string;
  onChange: (value: string) => void;
  onClear: () => void;
  parsedCount: number;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInsertVocalTag: (tag: string) => void;
}

export function TranscriptEditor({
  transcript,
  onChange,
  onClear,
  parsedCount,
  textareaRef,
  onInsertVocalTag,
}: TranscriptEditorProps) {
  const { t, locale } = useI18n();
  const charCount = transcript.length;
  const isOverLimit = charCount > TRANSCRIPT_MAX_CHARS;
  const usagePercent = Math.min(100, (charCount / TRANSCRIPT_MAX_CHARS) * 100);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      {/* Toolbar ringkas di atas lembar naskah */}
      <div className="flex shrink-0 items-center justify-between gap-3 pb-2">
        <label
          htmlFor="transcript-textarea"
          className="flex min-w-0 items-center gap-2.5 text-sm font-semibold tracking-tight text-room-100 font-display"
        >
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
          <span className="truncate">{t('transcriptLabel')}</span>
        </label>

        {transcript.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            aria-label={t('clearTranscriptAria')}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-room-800 bg-transparent px-3 py-1.5 text-xs font-medium text-room-400 transition-colors hover:border-room-700 hover:bg-room-800/60 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 lg:min-h-[36px]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t('clearTranscript')}
          </button>
        )}
      </div>

      {/* Lembar naskah: textarea nyata mengisi sisa tinggi, strip vocal tags
          menempel di kaki lembar seperti strip kontrol di meja studio. */}
      <div className="script-sheet flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-room-800 transition-colors focus-within:border-violet-400/60 focus-within:ring-2 focus-within:ring-violet-400/40">
        <div className="relative flex min-h-0 flex-1">
          {/* Garis margin naskah */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-6 hidden w-px bg-violet-400/20 sm:block"
          />
          <textarea
            ref={textareaRef}
            id="transcript-textarea"
            value={transcript}
            onChange={(e) => onChange(e.target.value)}
            spellCheck={false}
            placeholder={t('transcriptPlaceholder')}
            className="min-h-0 w-full min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-4 py-4 text-base leading-[1.85] text-room-50 placeholder:text-room-500 focus:outline-none sm:px-7 sm:py-5 sm:pl-11 lg:text-[15px]"
          />
        </div>

        {/* Meter pemakaian karakter */}
        <div aria-hidden="true" className="h-0.5 shrink-0 bg-room-800/80">
          <div
            className={`h-full transition-[width] duration-200 ${isOverLimit ? 'bg-rose-400' : 'bg-violet-400'}`}
            style={{ width: `${usagePercent}%` }}
          />
        </div>

        {/* Vocal Tags Cepat — satu strip horizontal, klik untuk menyisipkan
            ke posisi kursor; digeser menyamping di layar sempit. */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-t border-room-800 bg-deck px-3 py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="mr-1 shrink-0 text-[10px] font-semibold tracking-[0.14em] text-room-500 uppercase">
            {t('vocalTagsLabel')}
          </span>
          {VOCAL_TAGS.map((item) => (
            <button
              key={item.tag}
              type="button"
              onClick={() => onInsertVocalTag(item.tag)}
              title={item.label}
              className="min-h-[44px] shrink-0 cursor-pointer rounded-md border border-room-700/80 bg-room-900 px-2.5 py-1.5 font-mono text-[11px] whitespace-nowrap text-room-300 transition-colors hover:border-amber-400/60 hover:bg-room-800 hover:text-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-inset lg:min-h-[40px]"
            >
              {item.tag}
            </button>
          ))}
        </div>
      </div>

      {/* Status: hitungan selalu terlihat, catatan label lengkap di desktop */}
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-x-5 gap-y-1 pt-2.5 text-xs text-room-400">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
          <span className="font-medium text-room-200">
            {t('turnsDetected', { count: parsedCount })}
          </span>
          <span aria-hidden="true" className="text-room-700">·</span>
          <span className={isOverLimit ? 'font-semibold text-rose-300' : undefined}>
            {t('charCount', {
              count: formatCount(charCount, locale),
              max: formatCount(TRANSCRIPT_MAX_CHARS, locale),
            })}
          </span>
          <span aria-hidden="true" className="text-room-700">·</span>
          <span className="text-room-500">{t('autosaved')}</span>
        </div>
        <span className="hidden max-w-md text-right text-[11px] leading-snug text-room-500 lg:block">
          {t('labelsStrippedNote')}
        </span>
      </div>

      {isOverLimit && (
        <div
          role="alert"
          className="mt-2.5 flex shrink-0 items-start gap-2.5 rounded-lg border border-rose-800/70 bg-rose-950/40 p-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span className="leading-relaxed">
            {t('overLimitAlert', {
              max: formatCount(TRANSCRIPT_MAX_CHARS, locale),
              count: formatCount(charCount, locale),
            })}
          </span>
        </div>
      )}
    </div>
  );
}
