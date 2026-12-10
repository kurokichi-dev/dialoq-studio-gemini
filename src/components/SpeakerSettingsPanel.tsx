import { AlertCircle, Loader2, Play, Square } from 'lucide-react';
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

interface SpeakerSettingsPanelProps {
  speakers: SpeakerConfig[];
  /** API key Gemini user — dipakai preview suara, sama seperti generate. */
  apiKey: string;
  onSpeakerVoiceChange: (speaker: SpeakerId, voice: string) => void;
  onSpeakerStyleChange: (speaker: SpeakerId, style: string) => void;
  onInsertSpeakerLabel: (speaker: SpeakerId) => void;
}

const SPEAKER_ACCENT: Record<SpeakerId, { heading: string; hover: string }> = {
  'Speaker 1': { heading: 'text-sky-400', hover: 'hover:text-sky-300' },
  'Speaker 2': { heading: 'text-amber-400', hover: 'hover:text-amber-300' },
  'Speaker 3': { heading: 'text-emerald-400', hover: 'hover:text-emerald-300' },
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
      className="w-full min-h-[42px] px-3 py-2 text-sm bg-[#0B0F17] text-slate-100 border border-slate-700/80 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus:border-sky-400 transition-colors"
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

  return (
    <aside
      aria-label={t('speakerSettingsAria')}
      className="w-full lg:w-[340px] shrink-0 bg-[#111827] border border-slate-800/90 rounded-xl p-5 flex flex-col gap-6"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-100 tracking-tight">
          {t('speakerSettingsTitle')}
        </h2>
        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
          {t('speakerSettingsDesc')}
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
                {t('insertLabel')}
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`speaker-${speakerNumber}-voice`}
                className="block text-xs font-medium text-slate-300"
              >
                {t('prebuiltVoice')}
              </label>
              <div className="flex items-start gap-2">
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
                  className={`inline-flex items-center justify-center w-[42px] h-[42px] shrink-0 rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-60 disabled:cursor-not-allowed ${
                    isPlaying
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-300 hover:bg-sky-500/30'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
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
                  className="flex items-start gap-2 p-2.5 text-xs text-rose-200 bg-rose-950/40 border border-rose-800/70 rounded-lg"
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
                className="block text-xs font-medium text-slate-300"
              >
                {t('defaultStyle')}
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

    </aside>
  );
}
