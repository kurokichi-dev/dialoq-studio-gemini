import {
  PREBUILT_VOICES,
  VOCAL_TAGS,
  type SpeakerId,
} from '../utils/transcriptParser';

interface SpeakerSettingsPanelProps {
  speaker1Voice: string;
  speaker2Voice: string;
  speaker1Style: string;
  speaker2Style: string;
  onSpeaker1VoiceChange: (voice: string) => void;
  onSpeaker2VoiceChange: (voice: string) => void;
  onSpeaker1StyleChange: (style: string) => void;
  onSpeaker2StyleChange: (style: string) => void;
  onInsertVocalTag: (tag: string) => void;
  onInsertSpeakerLabel: (speaker: SpeakerId) => void;
}

export function SpeakerSettingsPanel({
  speaker1Voice,
  speaker2Voice,
  speaker1Style,
  speaker2Style,
  onSpeaker1VoiceChange,
  onSpeaker2VoiceChange,
  onSpeaker1StyleChange,
  onSpeaker2StyleChange,
  onInsertVocalTag,
  onInsertSpeakerLabel,
}: SpeakerSettingsPanelProps) {
  return (
    <aside
      aria-label="Pengaturan Speaker"
      className="w-full lg:w-[340px] shrink-0 bg-[#111827] border border-slate-800/90 rounded-xl p-5 flex flex-col gap-6"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-100 tracking-tight">
          Pengaturan Speaker
        </h2>
        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
          Pilih prebuilt voice dan gaya bicara default untuk masing-masing pembicara.
        </p>
      </div>

      {/* Speaker 1 Config */}
      <section aria-labelledby="speaker-1-heading" className="pt-4 border-t border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 id="speaker-1-heading" className="text-sm font-semibold text-sky-400">
            Speaker 1
          </h3>
          <button
            type="button"
            onClick={() => onInsertSpeakerLabel('Speaker 1')}
            className="min-h-[32px] text-xs font-medium text-slate-300 hover:text-sky-300 transition-colors px-2.5 py-1 rounded bg-slate-800/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Sisipkan Label
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="speaker-1-voice"
            className="block text-xs font-medium text-slate-300"
          >
            Prebuilt Voice
          </label>
          <select
            id="speaker-1-voice"
            value={speaker1Voice}
            onChange={(e) => onSpeaker1VoiceChange(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
          >
            {PREBUILT_VOICES.map((voice) => (
              <option key={voice.name} value={voice.name}>
                {voice.name} — {voice.tone}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="speaker-1-style"
            className="block text-xs font-medium text-slate-300"
          >
            Style Default
          </label>
          <input
            id="speaker-1-style"
            type="text"
            value={speaker1Style}
            onChange={(e) => onSpeaker1StyleChange(e.target.value)}
            placeholder="casual, witty young Indonesian storyteller"
            className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 placeholder:text-slate-500 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
          />
        </div>
      </section>

      {/* Speaker 2 Config */}
      <section aria-labelledby="speaker-2-heading" className="pt-4 border-t border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 id="speaker-2-heading" className="text-sm font-semibold text-amber-400">
            Speaker 2
          </h3>
          <button
            type="button"
            onClick={() => onInsertSpeakerLabel('Speaker 2')}
            className="min-h-[32px] text-xs font-medium text-slate-300 hover:text-amber-300 transition-colors px-2.5 py-1 rounded bg-slate-800/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Sisipkan Label
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="speaker-2-voice"
            className="block text-xs font-medium text-slate-300"
          >
            Prebuilt Voice
          </label>
          <select
            id="speaker-2-voice"
            value={speaker2Voice}
            onChange={(e) => onSpeaker2VoiceChange(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
          >
            {PREBUILT_VOICES.map((voice) => (
              <option key={voice.name} value={voice.name}>
                {voice.name} — {voice.tone}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="speaker-2-style"
            className="block text-xs font-medium text-slate-300"
          >
            Style Default
          </label>
          <input
            id="speaker-2-style"
            type="text"
            value={speaker2Style}
            onChange={(e) => onSpeaker2StyleChange(e.target.value)}
            placeholder="calm, deadpan elderly grandmother"
            className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 placeholder:text-slate-500 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
          />
        </div>
      </section>

      {/* Vocal Tags Quick Insert */}
      <section aria-labelledby="vocal-tags-heading" className="pt-4 border-t border-slate-800/80 space-y-2.5">
        <div>
          <h3 id="vocal-tags-heading" className="text-xs font-semibold text-slate-200">
            Vocal Tags Cepat
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Klik tag untuk menyisipkan ke posisi kursor di editor.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {VOCAL_TAGS.map((item) => (
            <button
              key={item.tag}
              type="button"
              onClick={() => onInsertVocalTag(item.tag)}
              title={item.label}
              className="min-h-[36px] px-2.5 py-1.5 text-xs font-mono text-slate-300 bg-[#0B0F17] hover:bg-slate-800 hover:text-sky-300 border border-slate-800 hover:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.tag}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
