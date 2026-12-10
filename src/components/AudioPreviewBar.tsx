import { Download, Loader2, Pause, Play, Volume2, AlertCircle, X, AudioLines } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../utils/audioUtils';
import { useI18n } from '../utils/i18nContext';

interface AudioPreviewBarProps {
  isGenerating: boolean;
  canGenerate: boolean;
  hasApiKey: boolean;
  audioUrl: string | null;
  errorMessage: string | null;
  lastTurnCount: number | null;
  /** Jumlah speaker berbeda di naskah — 1 berarti hasil single-speaker. */
  speakerCount: number;
  onGenerate: () => void;
  onCancel: () => void;
}

export function AudioPreviewBar({
  isGenerating,
  canGenerate,
  hasApiKey,
  audioUrl,
  errorMessage,
  lastTurnCount,
  speakerCount,
  onGenerate,
  onCancel,
}: AudioPreviewBarProps) {
  const { t } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [audioUrl]);

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleSeek = (nextTime: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  return (
    <section
      aria-label={t('previewSectionAria')}
      className="bg-[#111827] border border-slate-800/90 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-100">
            {t('generatePreviewTitle')}
          </h2>
          <p className="text-xs text-slate-400">
            {t('modelLine')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating || !canGenerate || !hasApiKey}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                {t('generating')}
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                {t('generateAudio')}
              </>
            )}
          </button>

          {isGenerating && (
            <button
              type="button"
              onClick={onCancel}
              aria-label={t('cancelAria')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              {t('cancel')}
            </button>
          )}
        </div>
      </div>

      {!hasApiKey && (
        <div
          role="status"
          className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-3 text-xs text-amber-200 bg-amber-950/30 border border-amber-800/50 rounded-lg"
        >
          <span>
            {t('noKeyBanner')}
          </span>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-300 hover:text-sky-200 underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            {t('createApiKey')}
          </a>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 text-xs text-rose-200 bg-rose-950/40 border border-rose-800/70 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {!audioUrl && !isGenerating && (
        <div className="flex items-center gap-3 px-4 py-5 border border-dashed border-slate-700/80 rounded-lg">
          <AudioLines className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
          <p className="text-xs text-slate-500 leading-relaxed">
            {t('noAudioEmpty')}
          </p>
        </div>
      )}

      {audioUrl && (
        <div
          data-testid="audio-player-container"
          className="pt-4 border-t border-slate-800/80 flex flex-col md:flex-row md:items-center gap-4"
        >
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur)) setDuration(dur);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            className="sr-only"
          />

          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? t('pauseAudio') : t('playAudio')}
              className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
              )}
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-medium truncate">
                  {speakerCount === 1 ? t('audioResultTitleSingle') : t('audioResultTitle')}{lastTurnCount ? ` · ${lastTurnCount} turns` : ''}
                </span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>
              <input
                type="range"
                aria-label={t('playbackProgressAria')}
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.05}
                value={Math.min(currentTime, duration > 0 ? duration : 1)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
            </div>
          </div>

          <a
            href={audioUrl}
            download="dialoq-tts-output.wav"
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Download className="w-4 h-4 text-sky-400" aria-hidden="true" />
            {t('downloadWav')}
          </a>
        </div>
      )}
    </section>
  );
}
