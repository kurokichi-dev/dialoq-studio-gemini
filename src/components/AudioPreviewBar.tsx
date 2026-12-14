import { Download, FileArchive, Loader2, Pause, Play, Volume2, AlertCircle, X, AudioLines } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { base64ToUint8Array, formatTime } from '../utils/audioUtils';
import { ChunkedGenerationError, generateChunksSequentially } from '../utils/chunkedGeneration';
import { planChunkPayloads } from '../utils/chunkPlanner';
import { applySpeedToWav, concatWavBytes, SPEED_MAX, SPEED_MIN, SPEED_STEP } from '../utils/wavAudio';
import {
  GENERATE_TIMEOUT_MS,
  requestGenerateAudio,
} from '../utils/generateAudio';
import { useI18n } from '../utils/i18nContext';
import {
  buildPerTurnZip,
  buildSingleTurnPayload,
  getPerTurnFileName,
  PER_TURN_ZIP_FILENAME,
  type PerTurnZipFile,
} from '../utils/perTurnExport';
import type { ParsedTurn, SpeakerConfig } from '../utils/transcriptParser';

interface AudioPreviewBarProps {
  isGenerating: boolean;
  canGenerate: boolean;
  hasApiKey: boolean;
  audioUrl: string | null;
  errorMessage: string | null;
  lastTurnCount: number | null;
  /** Jumlah speaker berbeda di naskah — 1 berarti hasil single-speaker. */
  speakerCount: number;
  /** Turn hasil merge — dipakai export per turn (sama seperti generate). */
  turns: ParsedTurn[];
  speakers: SpeakerConfig[];
  /** API key Gemini user — dipakai export per turn, sama seperti generate. */
  apiKey: string;
  speed: number;
  onSpeedChange: (speed: number) => void;
  isProcessingSpeed: boolean;
  generateProgress: { current: number; total: number } | null;
  resumeInfo: { current: number; total: number } | null;
  onGenerate: () => void;
  onResume: () => void;
  onCancel: () => void;
}

type ExportNoticeKind = 'success' | 'partial' | 'error' | 'cancelled';

export function AudioPreviewBar({
  isGenerating,
  canGenerate,
  hasApiKey,
  audioUrl,
  errorMessage,
  lastTurnCount,
  speakerCount,
  turns,
  speakers,
  apiKey,
  speed,
  onSpeedChange,
  isProcessingSpeed,
  generateProgress,
  resumeInfo,
  onGenerate,
  onResume,
  onCancel,
}: AudioPreviewBarProps) {
  const { t, locale } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // State export per turn — generate tiap turn satu per satu, lalu ZIP.
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    current: number;
    total: number;
    chunk?: number;
    chunks?: number;
  } | null>(null);
  const [exportNotice, setExportNotice] = useState<{
    kind: ExportNoticeKind;
    text: string;
  } | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportTimeoutRef = useRef<number | null>(null);
  const exportCancelledRef = useRef(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [audioUrl]);

  // Bersihkan request export yang tertinggal bila komponen dilepas
  // di tengah export — jangan biarkan abort jalan liar.
  useEffect(() => {
    return () => {
      if (exportTimeoutRef.current !== null) {
        window.clearTimeout(exportTimeoutRef.current);
      }
      exportAbortRef.current?.abort();
    };
  }, []);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /**
   * Export per turn: generate tiap turn hasil merge satu per satu lewat
   * endpoint yang sudah ada (satu turn = satu speaker → mode single-voice
   * fallback), lalu bungkus file bernomor urut jadi satu ZIP.
   *
   * Satu turn gagal tidak menghentikan turn lain: turn yang gagal dicatat
   * nomornya, sisanya tetap di-ZIP dan dilaporkan. Batal menghentikan
   * loop tanpa mengunduh apa pun.
   */
  const handleExportPerTurn = async () => {
    if (isExporting) return;
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setExportNotice({ kind: 'error', text: t('errorNoApiKey') });
      return;
    }
    if (turns.length === 0) return;

    setExportNotice(null);
    setIsExporting(true);
    exportCancelledRef.current = false;
    const total = turns.length;
    const successes: PerTurnZipFile[] = [];
    const failures: number[] = [];

    for (let i = 0; i < total; i++) {
      if (exportCancelledRef.current) break;
      setExportProgress({ current: i + 1, total });

      const turn = turns[i];
      const { payload, error } = buildSingleTurnPayload({
        turn,
        speakers,
        locale,
      });
      if (!payload || error) {
        failures.push(i + 1);
        continue;
      }

      try {
        const payloads = planChunkPayloads(payload);
        const parts = await generateChunksSequentially({
          items: payloads,
          onProgress: (chunk, chunks) =>
            setExportProgress({ current: i + 1, total, chunk, chunks }),
          request: async (chunkPayload) => {
            if (exportCancelledRef.current) {
              throw new DOMException('The operation was aborted.', 'AbortError');
            }
            const controller = new AbortController();
            exportAbortRef.current = controller;
            exportTimeoutRef.current = window.setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);
            try {
              const result = await requestGenerateAudio(chunkPayload, trimmedKey, controller.signal, locale);
              return base64ToUint8Array(result.audioBase64);
            } finally {
              if (exportTimeoutRef.current !== null) {
                window.clearTimeout(exportTimeoutRef.current);
                exportTimeoutRef.current = null;
              }
              if (exportAbortRef.current === controller) exportAbortRef.current = null;
            }
          },
        });
        successes.push({
          fileName: getPerTurnFileName(i, total, 'wav'),
          audioBytes: applySpeedToWav(concatWavBytes(parts), speed),
        });
      } catch (err: unknown) {
        const original = err instanceof ChunkedGenerationError ? err.originalError : err;
        if (original instanceof DOMException && original.name === 'AbortError' && exportCancelledRef.current) break;
        failures.push(i + 1);
      }
    }

    setIsExporting(false);
    setExportProgress(null);

    if (exportCancelledRef.current) {
      setExportNotice({ kind: 'cancelled', text: t('perTurnExportCancelled') });
      return;
    }
    if (successes.length === 0) {
      setExportNotice({
        kind: 'error',
        text: t('perTurnExportAllFailed', { failed: failures.join(', ') }),
      });
      return;
    }

    triggerDownload(buildPerTurnZip(successes), PER_TURN_ZIP_FILENAME);
    if (failures.length > 0) {
      setExportNotice({
        kind: 'partial',
        text: t('perTurnExportPartial', {
          success: successes.length,
          total,
          failed: failures.join(', '),
        }),
      });
    } else {
      setExportNotice({
        kind: 'success',
        text: t('perTurnExportSuccess', { count: successes.length }),
      });
    }
  };

  const handleCancelExport = () => {
    exportCancelledRef.current = true;
    exportAbortRef.current?.abort();
  };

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

      <div className="grid gap-2 sm:grid-cols-[10rem_1fr_4rem] sm:items-center">
        <label htmlFor="global-speed" className="text-xs font-semibold text-slate-200">
          {t('speedLabel')}
        </label>
        <input
          id="global-speed"
          type="range"
          min={SPEED_MIN}
          max={SPEED_MAX}
          step={SPEED_STEP}
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="w-full h-2 bg-slate-800 rounded-lg accent-sky-400 cursor-pointer"
        />
        <output htmlFor="global-speed" className="text-sm font-mono tabular-nums text-sky-300 sm:text-right">
          {locale === 'id' ? speed.toFixed(2).replace('.', ',') : speed.toFixed(2)}x
        </output>
        <p className="text-xs text-slate-500 leading-relaxed sm:col-span-3">{t('speedHint')}</p>
        {isProcessingSpeed && (
          <p role="status" className="text-xs text-slate-400 sm:col-span-3">{t('speedProcessing')}</p>
        )}
      </div>

      {isGenerating && generateProgress && (
        <div role="status" aria-live="polite" className="space-y-2">
          <p className="text-xs font-medium text-sky-200">
            {t('generateProgress', generateProgress)}
          </p>
          <div
            role="progressbar"
            aria-label={t('generateProgress', generateProgress)}
            aria-valuemin={0}
            aria-valuemax={generateProgress.total}
            aria-valuenow={generateProgress.current}
            className="h-2 overflow-hidden rounded-full bg-slate-800"
          >
            <div
              className="h-full bg-sky-400 transition-all"
              style={{ width: `${(generateProgress.current / generateProgress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {!isGenerating && resumeInfo && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onResume}
            disabled={!canGenerate || !hasApiKey}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-300 hover:bg-amber-200 disabled:bg-slate-800 disabled:text-slate-500 rounded-lg transition-colors cursor-pointer"
          >
            {t('resumeGenerate', resumeInfo)}
          </button>
          <p className="text-xs text-slate-400">{t('resumeHint')}</p>
        </div>
      )}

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

      {/* Export Per Turn — pilihan kedua selain download satu file di atas:
          tiap turn jadi file bernomor urut dalam satu ZIP. Tidak bergantung
          pada audio hasil generate utuh; generate per turn jalan sendiri. */}
      <div className="pt-4 border-t border-slate-800/80 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            {t('perTurnExportTitle')}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
            {t('perTurnExportDesc')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportPerTurn()}
            disabled={isExporting || !hasApiKey || !canGenerate}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                {exportProgress
                  ? exportProgress.chunks && exportProgress.chunks > 1
                    ? t('perTurnExportChunkProgress', {
                        current: exportProgress.current,
                        total: exportProgress.total,
                        chunk: exportProgress.chunk ?? 1,
                        chunks: exportProgress.chunks,
                      })
                    : t('perTurnExportProgress', {
                        current: exportProgress.current,
                        total: exportProgress.total,
                      })
                  : t('perTurnExportButton')}
              </>
            ) : (
              <>
                <FileArchive className="w-4 h-4 text-sky-400" aria-hidden="true" />
                {t('perTurnExportButton')}
              </>
            )}
          </button>

          {isExporting && (
            <button
              type="button"
              onClick={handleCancelExport}
              aria-label={t('perTurnExportCancelAria')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              {t('cancel')}
            </button>
          )}
        </div>

        {exportNotice && (
          <div
            role={exportNotice.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 p-3.5 text-xs leading-relaxed rounded-lg border ${
              exportNotice.kind === 'error'
                ? 'text-rose-200 bg-rose-950/40 border-rose-800/70'
                : exportNotice.kind === 'partial'
                  ? 'text-amber-200 bg-amber-950/30 border-amber-800/50'
                  : exportNotice.kind === 'success'
                    ? 'text-emerald-200 bg-emerald-950/40 border-emerald-800/70'
                    : 'text-slate-300 bg-slate-800/60 border-slate-700'
            }`}
          >
            {exportNotice.kind === 'error' && (
              <AlertCircle
                className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{exportNotice.text}</span>
          </div>
        )}
      </div>
    </section>
  );
}
