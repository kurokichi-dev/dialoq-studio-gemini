import { Trash2 } from 'lucide-react';
import type { RefObject } from 'react';

interface TranscriptEditorProps {
  transcript: string;
  onChange: (value: string) => void;
  onClear: () => void;
  parsedCount: number;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

export function TranscriptEditor({
  transcript,
  onChange,
  onClear,
  parsedCount,
  textareaRef,
}: TranscriptEditorProps) {
  const charCount = transcript.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          htmlFor="transcript-textarea"
          className="text-sm font-medium text-slate-200"
        >
          Transcript Dialog
        </label>

        {transcript.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Bersihkan transcript"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-rose-300 bg-transparent hover:bg-slate-800/60 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Bersihkan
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
        placeholder={`Paste naskah dengan format:\nSpeaker 1: Halo Nek! <short pause> Apa kabar?\nSpeaker 2: <chuckle> Baik, Cu. Sini duduk.\nSpeaker 3: Bapak ikut nimbrung ya.\n\nMendukung baris baru maupun inline dalam satu paragraf, serta vocal tags seperti <short pause>, <long pause>, <chuckle>, <sigh>, <gasp>.`}
        className="w-full min-h-[290px] p-4 text-sm leading-relaxed font-mono bg-[#0B0F17] text-slate-100 placeholder:text-slate-500 border border-slate-800 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 resize-y transition-colors"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span>{parsedCount} turns terdeteksi</span>
          <span aria-hidden="true">·</span>
          <span>{charCount} karakter</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-500">✓ Tersimpan otomatis di browser ini</span>
        </div>
        <span>
          Label Speaker 1:, Speaker 2:, Speaker 3:, dan ## Transcript: otomatis dibersihkan sebelum dikirim ke API.
        </span>
      </div>
    </div>
  );
}
