import { FileText, RotateCcw } from 'lucide-react';
import type { ParsedTurn, SpeakerConfig, SpeakerId } from '../utils/transcriptParser';

const SPEAKER_DISPLAY: Record<SpeakerId, { color: string }> = {
  'Speaker 1': { color: 'text-sky-400' },
  'Speaker 2': { color: 'text-amber-400' },
  'Speaker 3': { color: 'text-emerald-400' },
};

function renderTextWithVocalTags(text: string) {
  const segments = text.split(/(<[^<>]+>|\|[^|]+\|)/g);
  return segments.map((segment, idx) => {
    if (/^(?:<[^<>]+>|\|[^|]+\|)$/.test(segment)) {
      return (
        <span key={idx} className="font-mono text-[13px] text-sky-300/90">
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
  const configBySpeaker = new Map<SpeakerId, SpeakerConfig>(
    speakers.map((s) => [s.speaker, s])
  );
  if (turns.length === 0) {
    return (
      <div className="py-12 px-6 text-center bg-[#0B0F17] border border-slate-800 rounded-xl flex flex-col items-center justify-center gap-3">
        <p className="text-sm font-medium text-slate-200">
          Belum ada turn dialog yang terdeteksi
        </p>
        <p className="text-xs text-slate-400 max-w-md leading-relaxed">
          Pastikan naskah menggunakan awalan{' '}
          <code className="text-sky-400">Speaker 1:</code>,{' '}
          <code className="text-amber-400">Speaker 2:</code>, atau{' '}
          <code className="text-emerald-400">Speaker 3:</code> di awal baris atau di dalam paragraf.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Load Sample Template
          </button>
          <button
            type="button"
            onClick={onSwitchToEditor}
            className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Kembali ke Editor
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Pratinjau array <code className="text-slate-300">speechMetadata</code> per baris (label speaker &amp; header sudah dibersihkan).
        </span>
        <span className="tabular-nums text-slate-300 font-medium">
          Total: {turns.length} turns
        </span>
      </div>

      <div
        data-testid="parsed-turns-list"
        className="bg-[#0B0F17] border border-slate-800 rounded-xl divide-y divide-slate-800/80 overflow-hidden"
      >
        {turns.map((turn) => {
          const config = configBySpeaker.get(turn.speaker);
          const defaultStyle = config?.defaultStyle ?? '';
          const voiceName = config?.voiceName ?? '';
          const hasOverride = Boolean(turn.customStyle && turn.customStyle.trim().length > 0);

          return (
            <div
              key={turn.id}
              className="p-4 hover:bg-slate-900/40 transition-colors space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono tabular-nums text-slate-500">
                    {String(turn.index + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true" className="text-slate-700">
                    /
                  </span>
                  <span
                    className={`font-semibold ${SPEAKER_DISPLAY[turn.speaker].color}`}
                  >
                    {turn.speaker}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-400">Voice: {voiceName}</span>
                </div>

                {hasOverride && (
                  <button
                    type="button"
                    onClick={() => onResetTurnStyle(turn.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset ke default
                  </button>
                )}
              </div>

              <p className="text-sm text-slate-100 leading-relaxed">
                {renderTextWithVocalTags(turn.text)}
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                <label
                  htmlFor={`turn-style-${turn.id}`}
                  className="text-xs text-slate-400 shrink-0 sm:w-28"
                >
                  Style baris ini:
                </label>
                <input
                  id={`turn-style-${turn.id}`}
                  type="text"
                  value={turn.customStyle ?? ''}
                  onChange={(e) => onUpdateTurnStyle(turn.id, e.target.value)}
                  placeholder={defaultStyle ? `Default: ${defaultStyle}` : 'Masukkan style khusus untuk baris ini...'}
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs bg-[#111827] text-slate-100 placeholder:text-slate-500 border border-slate-800 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
