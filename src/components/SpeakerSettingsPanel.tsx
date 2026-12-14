import { AlertCircle, Loader2, Play, Square, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { base64ToAudioBlob } from '../utils/audioUtils';
import {
  GENERATE_TIMEOUT_MS,
  requestGenerateAudio,
} from '../utils/generateAudio';
import { useI18n } from '../utils/i18nContext';
import {
  buildVoicePreviewPayload,
  getCachedVoicePreview,
  getVoicePreviewCacheKey,
  setCachedVoicePreview,
  type VoicePreviewCacheEntry,
} from '../utils/voicePreview';
import {
  PREBUILT_VOICES,
  type SpeakerConfig,
  type SpeakerId,
  type VoiceGender,
} from '../utils/transcriptParser';
import type { CharacterPreset } from '../utils/presets';
import type { GenerationMode } from '../utils/generationMode';
import { PresetDialog } from './PresetDialog';

interface SpeakerSettingsPanelProps {
  speakers: SpeakerConfig[];
  /** Batas speaker audio gabungan mengikuti mode ini (2 Hemat, 3 Konsisten). */
  generationMode: GenerationMode;
  /** API key Gemini user — dipakai preview suara, sama seperti generate. */
  apiKey: string;
  onSpeakerVoiceChange: (speaker: SpeakerId, voice: string) => void;
  onSpeakerStyleChange: (speaker: SpeakerId, style: string) => void;
  onInsertSpeakerLabel: (speaker: SpeakerId) => void;
}

// Warna channel tiap pemeran — konsisten di seluruh Ruang Rekaman:
// Speaker 1 violet, Speaker 2 emas, Speaker 3 cyan.
const SPEAKER_ACCENT: Record<
  SpeakerId,
  {
    heading: string;
    hover: string;
    rail: string;
    avatar: string;
    preview: string;
    previewPlaying: string;
    focus: string;
  }
> = {
  'Speaker 1': {
    heading: 'text-violet-200',
    hover: 'hover:text-violet-200',
    rail: 'bg-violet-400',
    avatar: 'bg-violet-400/15 border-violet-300/70 text-violet-200',
    preview:
      'bg-violet-400 hover:bg-violet-300 border-violet-300 text-room-950',
    previewPlaying:
      'bg-violet-400/20 border-violet-300 text-violet-200 hover:bg-violet-400/30',
    focus: 'focus-visible:ring-violet-300',
  },
  'Speaker 2': {
    heading: 'text-amber-300',
    hover: 'hover:text-amber-300',
    rail: 'bg-amber-400',
    avatar: 'bg-amber-400/15 border-amber-400/70 text-amber-300',
    preview:
      'bg-amber-400 hover:bg-amber-300 border-amber-300 text-room-950',
    previewPlaying:
      'bg-amber-400/20 border-amber-400 text-amber-300 hover:bg-amber-400/30',
    focus: 'focus-visible:ring-amber-300',
  },
  'Speaker 3': {
    heading: 'text-cyan-200',
    hover: 'hover:text-cyan-200',
    rail: 'bg-cyan-300',
    avatar: 'bg-cyan-300/15 border-cyan-300/70 text-cyan-200',
    preview: 'bg-cyan-300 hover:bg-cyan-200 border-cyan-200 text-room-950',
    previewPlaying:
      'bg-cyan-300/20 border-cyan-300 text-cyan-200 hover:bg-cyan-300/30',
    focus: 'focus-visible:ring-cyan-300',
  },
};

function VoiceSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (voice: string) => void;
}) {
  const { t } = useI18n();
  const genderGroups: Array<{ gender: VoiceGender; label: string }> = [
    { gender: 'female', label: t('genderFemale') },
    { gender: 'male', label: t('genderMale') },
  ];
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full min-h-11 lg:min-h-10 px-3 py-2 text-sm bg-room-950 text-room-100 border border-room-700/80 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus:border-violet-300 transition-colors"
    >
      {genderGroups.map((group) => (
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
  generationMode,
  apiKey,
  onSpeakerVoiceChange,
  onSpeakerStyleChange,
  onInsertSpeakerLabel,
}: SpeakerSettingsPanelProps) {
  const { t, locale } = useI18n();

  // State preview suara — hanya satu preview yang boleh berbunyi dalam
  // satu waktu, jadi speaker yang sedang memuat/memutar disimpan tunggal.
  const [playingSpeaker, setPlayingSpeaker] = useState<SpeakerId | null>(null);
  const [loadingSpeaker, setLoadingSpeaker] = useState<SpeakerId | null>(null);
  const [presetSpeaker, setPresetSpeaker] = useState<SpeakerId | null>(null);
  const [previewErrors, setPreviewErrors] = useState<
    Partial<Record<SpeakerId, string>>
  >({});

  // Satu elemen Audio bersama untuk semua preview (jalur playback yang
  // sama seperti AudioPreviewBar: Blob dari base64 + HTMLAudioElement).
  // Dibuat malas supaya tidak ada Audio di luar interaksi browser.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  // AbortController + timer untuk request preview yang sedang berjalan —
  // pola yang sama seperti request generate utama di App (timeout 120 dtk).
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewTimeoutRef = useRef<number | null>(null);
  const previewAbortReasonRef = useRef<'timeout' | null>(null);

  const getAudio = () => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    return audioRef.current;
  };

  const revokeObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  // Menghentikan preview apa pun yang sedang berbunyi/memuat — dipakai
  // saat tombol stop ditekan, saat preview lain dimulai, dan saat voice
  // speaker yang sedang di-preview diganti.
  const stopPreviewAudio = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    previewAbortReasonRef.current = null;
    previewAbortRef.current?.abort();
    if (previewTimeoutRef.current !== null) {
      window.clearTimeout(previewTimeoutRef.current);
      previewTimeoutRef.current = null;
    }
    setPlayingSpeaker(null);
    setLoadingSpeaker(null);
  };

  // Bersihkan request/audio yang tertinggal bila panel dilepas di tengah
  // preview (mis. navigasi) — jangan biarkan abort/audio jalan liar.
  useEffect(() => {
    return () => {
      if (previewTimeoutRef.current !== null) {
        window.clearTimeout(previewTimeoutRef.current);
      }
      previewAbortRef.current?.abort();
      const audio = audioRef.current;
      if (audio) audio.pause();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const playPreviewEntry = async (
    entry: VoicePreviewCacheEntry,
    speaker: SpeakerId
  ) => {
    const audio = getAudio();
    revokeObjectUrl();
    const blob = base64ToAudioBlob(entry.audioBase64, entry.mimeType);
    const url = URL.createObjectURL(blob);
    objectUrlRef.current = url;
    audio.src = url;
    audio.onended = () => {
      setPlayingSpeaker((prev) => (prev === speaker ? null : prev));
      audio.currentTime = 0;
    };
    try {
      await audio.play();
      setPlayingSpeaker(speaker);
    } catch {
      revokeObjectUrl();
      setPreviewErrors((prev) => ({
        ...prev,
        [speaker]: t('errorConnection'),
      }));
    }
  };

  const handlePreviewClick = async (config: SpeakerConfig) => {
    const speaker = config.speaker;
    if (loadingSpeaker === speaker) return;
    if (playingSpeaker === speaker) {
      stopPreviewAudio();
      return;
    }

    // Satu preview dalam satu waktu — hentikan yang lain dulu.
    stopPreviewAudio();
    setPreviewErrors((prev) => ({ ...prev, [speaker]: undefined }));

    // Petunjuk yang sama seperti generate bila key belum diisi.
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setPreviewErrors((prev) => ({ ...prev, [speaker]: t('errorNoApiKey') }));
      return;
    }

    const cacheKey = getVoicePreviewCacheKey(config.voiceName, locale);
    const cached = getCachedVoicePreview(cacheKey);
    if (cached) {
      await playPreviewEntry(cached, speaker);
      return;
    }

    const controller = new AbortController();
    previewAbortRef.current = controller;
    previewAbortReasonRef.current = null;
    previewTimeoutRef.current = window.setTimeout(() => {
      previewAbortReasonRef.current = 'timeout';
      controller.abort();
    }, GENERATE_TIMEOUT_MS);
    setLoadingSpeaker(speaker);

    try {
      const payload = buildVoicePreviewPayload({
        speaker,
        voiceName: config.voiceName,
        locale,
        style: config.defaultStyle,
      });
      const result = await requestGenerateAudio(
        payload,
        trimmedKey,
        controller.signal,
        locale
      );
      const entry: VoicePreviewCacheEntry = {
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
      };
      setCachedVoicePreview(cacheKey, entry);
      await playPreviewEntry(entry, speaker);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Abort karena user menghentikan/ganti voice: diam saja.
        // Hanya timeout yang dilaporkan sebagai error.
        if (previewAbortReasonRef.current === 'timeout') {
          setPreviewErrors((prev) => ({
            ...prev,
            [speaker]: t('errorTimeout'),
          }));
        }
      } else {
        const msg =
          err instanceof Error ? err.message : t('errorConnection');
        setPreviewErrors((prev) => ({ ...prev, [speaker]: msg }));
      }
    } finally {
      if (previewTimeoutRef.current !== null) {
        window.clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = null;
      }
      if (previewAbortRef.current === controller) {
        previewAbortRef.current = null;
      }
      setLoadingSpeaker((prev) => (prev === speaker ? null : prev));
    }
  };

  // Ganti voice menghentikan preview speaker itu bila sedang berbunyi
  // atau memuat — audio yang terdengar harus selalu voice yang terpilih.
  const handleVoiceChange = (speaker: SpeakerId, voice: string) => {
    if (playingSpeaker === speaker || loadingSpeaker === speaker) {
      stopPreviewAudio();
    }
    setPreviewErrors((prev) => ({ ...prev, [speaker]: undefined }));
    onSpeakerVoiceChange(speaker, voice);
  };

  // Preset hanya memasang voice + style pemeran itu; naskah tidak disentuh.
  // Voice asing (preset lama/rusak) tidak dipasang.
  const handleApplyPreset = (speaker: SpeakerId, preset: CharacterPreset) => {
    if (PREBUILT_VOICES.some((voice) => voice.name === preset.voiceName)) {
      handleVoiceChange(speaker, preset.voiceName);
    }
    if (preset.style.trim()) onSpeakerStyleChange(speaker, preset.style);
  };

  const presetConfig = speakers.find((config) => config.speaker === presetSpeaker);

  return (
    <aside
      aria-label={t('speakerSettingsAria')}
      className="w-full h-full min-h-0 overflow-y-auto bg-rail flex flex-col"
    >
      <div className="sticky top-0 z-10 shrink-0 bg-rail/95 backdrop-blur px-5 pt-5 pb-4 lg:pt-4 lg:pb-3 border-b border-room-800">
        <div className="flex items-center gap-3">
          <h2 className="flex-1 min-w-0 text-base font-semibold text-room-50 tracking-tight">
            {t('castTitle')}
          </h2>
          <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2 h-2 rounded-full bg-violet-400" />
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span className="w-2 h-2 rounded-full bg-cyan-300" />
          </span>
        </div>
        <p className="mt-1 text-xs lg:text-[11px] text-room-400 leading-relaxed lg:leading-snug">
          {generationMode === 'consistent' ? t('castHintConsistent') : t('castHintEfficient')}
        </p>
      </div>

      {speakers.map((config, idx) => {
        const speakerNumber = idx + 1;
        const accent = SPEAKER_ACCENT[config.speaker];
        const isPlaying = playingSpeaker === config.speaker;
        const isLoading = loadingSpeaker === config.speaker;
        const previewError = previewErrors[config.speaker];
        const previewLabel = isLoading
          ? t('voicePreviewLoadingAria', { speaker: config.speaker })
          : isPlaying
            ? t('voicePreviewStopAria', { speaker: config.speaker })
            : t('voicePreviewPlayAria', { speaker: config.speaker });
        return (
          <section
            key={config.speaker}
            aria-labelledby={`speaker-${speakerNumber}-heading`}
            className="channel-strip relative shrink-0 bg-room-900/50 border-b border-room-800/80 pl-6 pr-5 py-5 lg:py-3 space-y-4 lg:space-y-2"
          >
            <span
              className={`absolute left-0 top-0 bottom-0 w-1 ${accent.rail}`}
              aria-hidden="true"
            />
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-full border-2 font-display text-sm font-bold shrink-0 ${accent.avatar}`}
                aria-hidden="true"
              >
                {speakerNumber}
              </span>
              <div className="flex-1 min-w-0">
                <h3
                  id={`speaker-${speakerNumber}-heading`}
                  className={`text-sm font-semibold tracking-tight truncate ${accent.heading}`}
                >
                  {config.speaker}
                </h3>
                <p
                  className="text-[11px] font-mono text-room-500 truncate"
                  aria-hidden="true"
                >
                  {config.voiceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInsertSpeakerLabel(config.speaker)}
                className={`min-h-11 lg:min-h-9 text-xs font-medium text-room-300 ${accent.hover} transition-colors px-3 rounded-full bg-room-800/70 hover:bg-room-800 border border-room-800 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 ${accent.focus}`}
              >
                {t('insertLabel')}
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`speaker-${speakerNumber}-voice`}
                className="block lg:sr-only text-[11px] font-semibold uppercase tracking-[0.14em] text-room-500"
              >
                {t('prebuiltVoice')}
              </label>
              <div className="flex items-center gap-2.5">
                <div className="flex-1 min-w-0">
                  <VoiceSelect
                    id={`speaker-${speakerNumber}-voice`}
                    value={config.voiceName}
                    onChange={(voice) =>
                      handleVoiceChange(config.speaker, voice)
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handlePreviewClick(config)}
                  disabled={isLoading}
                  aria-label={previewLabel}
                  title={previewLabel}
                  className={`inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 shrink-0 rounded-full border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 ${accent.focus} disabled:opacity-60 disabled:cursor-not-allowed ${
                    isPlaying ? accent.previewPlaying : accent.preview
                  }`}
                >
                  {isLoading ? (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : isPlaying ? (
                    <Square className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                  )}
                </button>
              </div>
              {previewError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 text-xs text-rose-200 bg-rose-950/40 border border-rose-800/70 rounded-xl"
                >
                  <AlertCircle
                    className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{previewError}</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`speaker-${speakerNumber}-style`}
                className="block lg:sr-only text-[11px] font-semibold uppercase tracking-[0.14em] text-room-500"
              >
                {t('defaultStyle')}
              </label>
              <input
                id={`speaker-${speakerNumber}-style`}
                type="text"
                value={config.defaultStyle}
                onChange={(e) => onSpeakerStyleChange(config.speaker, e.target.value)}
                placeholder={config.defaultStyle}
                className="w-full min-h-11 lg:min-h-10 px-3 py-2 text-sm bg-room-950 text-room-100 placeholder:text-room-500 border border-room-700/80 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus:border-violet-300 transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => setPresetSpeaker(config.speaker)}
              aria-haspopup="dialog"
              className={`inline-flex min-h-11 lg:min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-room-800 bg-room-800/70 px-3 text-xs font-medium text-room-300 transition-colors hover:bg-room-800 ${accent.hover} focus:outline-none focus-visible:ring-2 ${accent.focus}`}
            >
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              {t('presetButton')}
            </button>
          </section>
        );
      })}

      {presetConfig && (
        <PresetDialog
          config={presetConfig}
          onApply={(preset) => handleApplyPreset(presetConfig.speaker, preset)}
          onClose={() => setPresetSpeaker(null)}
        />
      )}
    </aside>
  );
}
