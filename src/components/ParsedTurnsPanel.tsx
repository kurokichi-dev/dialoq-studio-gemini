import { FileText, RotateCcw } from 'lucide-react';
import { useI18n } from '../utils/i18nContext';
import type { ParsedTurn, SpeakerConfig, SpeakerId } from '../utils/transcriptParser';

/* Warna tetap per speaker di seluruh ruang: 1 violet, 2 emas, 3 cyan. */
const SPEAKER_DISPLAY: Record<
  SpeakerId,
  { number: string; color: string; rail: string; avatar: string }
> = {
  'Speaker 1': {
    number: '1',
    color: 'text-violet-300',
    rail: 'bg-violet-400',
    avatar: 'bg-violet-400/15 text-violet-200 ring-violet-400/60',
  },
  'Speaker 2': {
    number: '2',
    color: 'text-amber-300',
    rail: 'bg-amber-400',
    avatar: 'bg-amber-400/15 text-amber-200 ring-amber-400/60',
  },
  'Speaker 3': {
    number: '3',
    color: 'text-cyan-300',
    rail: 'bg-cyan-300',
    avatar: 'bg-cyan-300/10 text-cyan-200 ring-cyan-300/60',
  },
};

function renderTextWithVocalTags(text: string) {
  const segments = text.split(/(<[^<>]+>|\|[^|]+\|)/g);
  return segments.map((segment, idx) => {
    if (/^(?:<[^<>]+>|\|[^|]+\|)$/.test(segment)) {
      return (
        <span
          key={idx}
          className="mx-0.5 rounded border border-amber-400/30 bg-amber-400/10 px-1 py-0.5 font-mono text-[12px] whitespace-nowrap text-amber-200"
        >
          {segment}
        </span>
      );
    }
    return <span key={idx}>{segment}</span>;
  });
}

interface ParsedTurnsPanelProps {
  turns: ParsedTurn[];
  speakers: SpeakerConfig[];
  onUpdateTurnStyle: (turnId: string, style: string) => void;
  onResetTurnStyle: (turnId: string) => void;
  onSwitchToEditor: () => void;
  onLoadSample: () => void;
}

export function ParsedTurnsPanel({
  turns,
  speakers,
  onUpdateTurnStyle,
  onResetTurnStyle,
  onSwitchToEditor,
  onLoadSample,
}: ParsedTurnsPanelProps) {
  const { t } = useI18n();
  const configBySpeaker = new Map<SpeakerId, SpeakerConfig>(
    speakers.map((s) => [s.speaker, s])
  );
  if (turns.length === 0) {
    return (
      <div className="script-sheet flex h-full min-h-0 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-room-700 px-6 py-12 text-center">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-400/10 ring-1 ring-violet-400/40"
        >
          <FileText className="h-5 w-5 text-violet-300" />
        </span>
        <p className="text-sm font-semibold text-room-100 font-display">
          {t('noTurnsTitle')}
        </p>
        <p className="max-w-md text-xs leading-relaxed text-room-400">
          {t('noTurnsDesc')}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-violet-300 px-4 py-2 text-xs font-semibold text-room-950 transition-colors hover:bg-violet-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            {t('loadSample')}
          </button>
          <button
            type="button"
            onClick={onSwitchToEditor}
            className="min-h-[44px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-room-700 bg-room-900 px-4 py-2 text-xs font-medium text-room-200 transition-colors hover:bg-room-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            {t('backToEditor')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 pb-2.5 text-xs text-room-400">
        <span className="min-w-0 leading-snug">{t('turnsPreviewNote')}</span>
        <span className="shrink-0 rounded-full border border-room-800 bg-room-900 px-2.5 py-1 font-medium whitespace-nowrap text-amber-200 tabular-nums">
          {t('totalTurns', { count: turns.length })}
        </span>
      </div>

      {/* Satu lembar naskah panjang yang scroll sendiri — bukan kartu-kartu. */}
      <div
        data-testid="parsed-turns-list"
        className="script-sheet min-h-0 min-w-0 flex-1 divide-y divide-room-800/80 overflow-x-hidden overflow-y-auto rounded-xl border border-room-800"
      >
        {turns.map((turn) => {
          const config = configBySpeaker.get(turn.speaker);
          const defaultStyle = config?.defaultStyle ?? '';
          const voiceName = config?.voiceName ?? '';
          const hasOverride = Boolean(turn.customStyle && turn.customStyle.trim().length > 0);
          const display = SPEAKER_DISPLAY[turn.speaker];

          return (
            <div
              key={turn.id}
              className="relative flex gap-3 px-4 py-4 transition-colors hover:bg-room-900/50 sm:gap-4 sm:px-5"
            >
              {/* Rel warna speaker — elemen sendiri supaya tidak tertimpa
                  warna border pembagi antar-turn */}
              <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${display.rail}`} />
              {/* Selokan naskah: avatar speaker + nomor turn */}
              <div className="flex w-9 shrink-0 flex-col items-center gap-1.5 pt-0.5">
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ring-1 font-display ${display.avatar}`}
                >
                  {display.number}
                </span>
                <span className="font-mono text-[11px] text-room-500 tabular-nums">
                  {String(turn.index + 1).padStart(2, '0')}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`text-sm font-semibold font-display ${display.color}`}>
                    {turn.speaker}
                  </span>
                  <span aria-hidden="true" className="text-room-700">
                    ·
                  </span>
                  <span className="text-xs text-room-400">
                    {t('voiceLabel')} {voiceName}
                  </span>

                  {hasOverride && (
                    <button
                      type="button"
                      onClick={() => onResetTurnStyle(turn.id)}
                      className="ml-auto inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-room-400 transition-colors hover:bg-room-800/70 hover:text-room-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('resetToDefault')}
                    </button>
                  )}
                </div>

                <p className="text-base leading-[1.75] break-words text-room-50 lg:text-[15px]">
                  {renderTextWithVocalTags(turn.text)}
                </p>

                <div className="flex flex-col gap-1.5 pt-1 sm:flex-row sm:items-center sm:gap-3">
                  <label
                    htmlFor={`turn-style-${turn.id}`}
                    className="shrink-0 text-[11px] font-medium tracking-wide text-room-500 sm:w-28"
                  >
                    {t('turnStyleLabel')}
                  </label>
                  <input
                    id={`turn-style-${turn.id}`}
                    type="text"
                    value={turn.customStyle ?? ''}
                    onChange={(e) => onUpdateTurnStyle(turn.id, e.target.value)}
                    placeholder={defaultStyle ? `${t('turnStyleDefaultPrefix')}${defaultStyle}` : t('turnStylePlaceholder')}
                    className={`min-h-[44px] w-full min-w-0 rounded-lg border bg-room-950/70 px-3 py-1.5 text-base text-room-100 transition-colors placeholder:text-room-500 focus:border-violet-400/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 lg:min-h-[40px] lg:text-sm ${
                      hasOverride ? 'border-amber-400/50' : 'border-room-800'
                    }`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
