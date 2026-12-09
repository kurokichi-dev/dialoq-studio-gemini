import {
  PREBUILT_VOICES,
  VOCAL_TAGS,
  type SpeakerConfig,
  type SpeakerId,
  type VoiceGender,
} from '../utils/transcriptParser';

interface SpeakerSettingsPanelProps {
  speakers: SpeakerConfig[];
  onSpeakerVoiceChange: (speaker: SpeakerId, voice: string) => void;
  onSpeakerStyleChange: (speaker: SpeakerId, style: string) => void;
  onInsertVocalTag: (tag: string) => void;
  onInsertSpeakerLabel: (speaker: SpeakerId) => void;
}

const SPEAKER_ACCENT: Record<SpeakerId, { heading: string; hover: string }> = {
  'Speaker 1': { heading: 'text-sky-400', hover: 'hover:text-sky-300' },
  'Speaker 2': { heading: 'text-amber-400', hover: 'hover:text-amber-300' },
  'Speaker 3': { heading: 'text-emerald-400', hover: 'hover:text-emerald-300' },
};

const GENDER_GROUPS: Array<{ gender: VoiceGender; label: string }> = [
  { gender: 'female', label: 'Perempuan' },
  { gender: 'male', label: 'Laki-laki' },
];

function VoiceSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (voice: string) => void;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
    >
      {GENDER_GROUPS.map((group) => (
        <optgroup key={group.gender} label={group.label}>
          {PREBUILT_VOICES.filter((voice) => voice.gender === group.gender).map(
            (voice) => (
              <option key={voice.name} value={voice.name}>
                {voice.name} — {voice.tone}
              </option>
            )
          )}
        </optgroup>
      ))}
    </select>
  );
}

export function SpeakerSettingsPanel({
  speakers,
  onSpeakerVoiceChange,
  onSpeakerStyleChange,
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
          Suara dikelompokkan Perempuan / Laki-laki.
        </p>
      </div>

      {speakers.map((config, idx) => {
        const speakerNumber = idx + 1;
        const accent = SPEAKER_ACCENT[config.speaker];
        return (
          <section
            key={config.speaker}
            aria-labelledby={`speaker-${speakerNumber}-heading`}
            className="pt-4 border-t border-slate-800/80 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                id={`speaker-${speakerNumber}-heading`}
                className={`text-sm font-semibold ${accent.heading}`}
              >
                {config.speaker}
              </h3>
              <button
                type="button"
                onClick={() => onInsertSpeakerLabel(config.speaker)}
                className={`min-h-[32px] text-xs font-medium text-slate-300 ${accent.hover} transition-colors px-2.5 py-1 rounded bg-slate-800/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400`}
              >
                + Sisipkan Label
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`speaker-${speakerNumber}-voice`}
                className="block text-xs font-medium text-slate-300"
              >
                Prebuilt Voice
              </label>
              <VoiceSelect
                id={`speaker-${speakerNumber}-voice`}
                value={config.voiceName}
                onChange={(voice) => onSpeakerVoiceChange(config.speaker, voice)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`speaker-${speakerNumber}-style`}
                className="block text-xs font-medium text-slate-300"
              >
                Style Default
              </label>
              <input
                id={`speaker-${speakerNumber}-style`}
                type="text"
                value={config.defaultStyle}
                onChange={(e) => onSpeakerStyleChange(config.speaker, e.target.value)}
                placeholder={config.defaultStyle}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 placeholder:text-slate-500 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
              />
            </div>
          </section>
        );
      })}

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
              className="min-h-[36px] px-2.5 py-1.5 text-xs font-mono text-slate-300 bg-[#0B0F17] hover:bg-slate-800 hover:text-sky-300 border border-slate-800 hover:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {item.tag}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}
