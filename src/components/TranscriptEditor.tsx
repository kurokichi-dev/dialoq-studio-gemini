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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          htmlFor="transcript-textarea"
          className="text-sm font-medium text-slate-200"
        >
          {t('transcriptLabel')}
        </label>

        {transcript.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            aria-label={t('clearTranscriptAria')}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-rose-300 bg-transparent hover:bg-slate-800/60 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            {t('clearTranscript')}
          </button>
        )}
      </div>

      <textarea
        ref={textareaRef}
        id="transcript-textarea"
        value={transcript}
        onChange={(e) => onChange(e.target.value)}
        rows={12}
        spellCheck={false}
        placeholder={t('transcriptPlaceholder')}
        className="w-full min-h-[290px] p-4 text-sm leading-relaxed font-mono bg-[#0B0F17] text-slate-100 placeholder:text-slate-500 border border-slate-800 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 resize-y transition-colors"
      />

      {/* Vocal Tags Cepat — di bawah editor, tempat tag dipakai: klik untuk
          menyisipkan ke posisi kursor di textarea. */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-slate-400 mr-1 shrink-0">
          {t('vocalTagsLabel')}
        </span>
        {VOCAL_TAGS.map((item) => (
          <button
            key={item.tag}
            type="button"
            onClick={() => onInsertVocalTag(item.tag)}
            title={item.label}
            className="min-h-[36px] px-2 py-1.5 text-xs font-mono text-slate-300 bg-[#0B0F17] hover:bg-slate-800 hover:text-sky-300 border border-slate-800 hover:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {item.tag}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span>{t('turnsDetected', { count: parsedCount })}</span>
          <span aria-hidden="true">·</span>
          <span className={isOverLimit ? 'text-rose-300 font-medium' : undefined}>
            {t('charCount', {
              count: formatCount(charCount, locale),
              max: formatCount(TRANSCRIPT_MAX_CHARS, locale),
            })}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-500">{t('autosaved')}</span>
        </div>
        <span>{t('labelsStrippedNote')}</span>
      </div>

      {isOverLimit && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 text-xs text-rose-200 bg-rose-950/40 border border-rose-800/70 rounded-lg"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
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
