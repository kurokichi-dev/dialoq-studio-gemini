import { Check, Download, FileArchive, History, Loader2, Pause, Play, AlertCircle, X, AudioLines } from 'lucide-react';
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
import { applyFinishingToWav, type FinishingSettings } from '../utils/audioFinishing';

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
  /** Status abstrak tiap bagian chunk (bukan waveform) — urut sesuai rencana. */
  chunkSegments: Array<'done' | 'active' | 'failed' | 'pending'>;
  onGenerate: () => void;
  onResume: () => void;
  onCancel: () => void;
  finishing: FinishingSettings;
  onFinishingChange: (finishing: FinishingSettings) => void;
  onDiscardResume: () => void;
  onOpenHistory: () => void;
  /** Pemberitahuan halus (mis. riwayat tidak bisa disimpan), bukan error generate. */
  noticeMessage: string | null;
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
  chunkSegments,
  onGenerate,
  onResume,
  onCancel,
  finishing,
  onFinishingChange,
  onDiscardResume,
  onOpenHistory,
  noticeMessage,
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
          // Urutan sama seperti preview: mentah -> speed -> finishing.
          audioBytes: applyFinishingToWav(applySpeedToWav(concatWavBytes(parts), speed), finishing),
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

  // Segmen chunk adalah status abstrak tiap bagian — bukan waveform audio.
  const chunkSegmentLabel = (
    status: (typeof chunkSegments)[number],
    current: number
  ) =>
    status === 'done'
      ? t('chunkPartDone', { current })
      : status === 'active'
        ? t('chunkPartActive', { current })
        : status === 'failed'
          ? t('chunkPartFailed', { current })
          : t('chunkPartPending', { current });

  const chunkSegmentClass: Record<(typeof chunkSegments)[number], string> = {
    done: 'bg-violet-300',
    active: 'chunk-active bg-[#e8b84b]',
    failed: 'bg-rose-400',
    pending: 'bg-room-800',
  };

  return (
    <section
      aria-label={t('previewSectionAria')}
      className="deck-face h-full overflow-y-auto border-t border-room-800/90 px-4 py-4 sm:px-5 lg:h-auto lg:overflow-visible lg:py-3"
    >
      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)_280px] lg:gap-0 xl:grid-cols-[224px_minmax(0,1fr)_304px]">
        {/* Kiri: transport — tombol Generate besar ala deck studio. */}
        <div className="flex min-w-0 flex-col gap-2.5 lg:pr-5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${isGenerating ? 'chunk-active bg-[#e8b84b]' : 'bg-cyan-300'}`}
            />
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-room-300">
              {t('deckTitle')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating || !canGenerate || !hasApiKey}
            className="flex min-h-[54px] w-full items-center gap-3 rounded-xl bg-[#e8b84b] px-3.5 py-2 text-left text-room-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_18px_rgb(5_2_12/0.35)] transition-colors hover:bg-[#f0c35e] disabled:cursor-not-allowed disabled:bg-room-800 disabled:text-room-500 disabled:shadow-none cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-current"
            >
              {isGenerating ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
              ) : (
                <span className="h-3.5 w-3.5 rounded-full bg-current" />
              )}
            </span>
            <span className="min-w-0 text-sm font-bold leading-tight">
              {isGenerating ? t('generating') : t('generateAudio')}
            </span>
          </button>

          {isGenerating && (
            <button
              type="button"
              onClick={onCancel}
              aria-label={t('cancelAria')}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-room-700 bg-room-800 px-4 py-2 text-sm font-semibold text-room-100 transition-colors hover:bg-room-700 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              {t('cancel')}
            </button>
          )}

          {!isGenerating && resumeInfo && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={onResume}
                disabled={!canGenerate || !hasApiKey}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-room-950 transition-colors hover:bg-violet-200 disabled:cursor-not-allowed disabled:bg-room-800 disabled:text-room-500 cursor-pointer"
              >
                {t('resumeGenerate', resumeInfo)}
              </button>
              <p className="text-[11px] leading-snug text-room-400">{t('resumeHint')}</p>
              <button
                type="button"
                onClick={onDiscardResume}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-room-400 transition-colors hover:bg-room-800/70 hover:text-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {t('resumeDiscard')}
              </button>
            </div>
          )}

          {speakerCount === 3 && (
            <p className="border-l-2 border-amber-400/70 pl-2.5 text-[11px] leading-snug text-amber-200">
              {t('threeSpeakerHint')}
            </p>
          )}

          <p className="mt-auto text-[11px] leading-snug text-room-500">{t('modelLine')}</p>
        </div>

        {/* Tengah: status bagian chunk, player, dan speed global. */}
        <div className="min-w-0 space-y-2 border-t border-room-800/70 pt-5 lg:border-x lg:border-t-0 lg:px-5 lg:pt-0">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-room-400">
                {t('chunkSegmentsAria')}
              </span>
              {isGenerating && generateProgress ? (
                <span
                  role="status"
                  aria-live="polite"
                  className="shrink-0 font-mono text-xs tabular-nums text-[#e8b84b]"
                >
                  {t('generateProgress', generateProgress)}
                </span>
              ) : chunkSegments.length > 0 ? (
                <span className="shrink-0 font-mono text-xs tabular-nums text-room-400">
                  {t('plannedParts', { count: chunkSegments.length })}
                </span>
              ) : null}
            </div>

            {chunkSegments.length > 0 ? (
              <div role="list" aria-label={t('chunkSegmentsAria')} className="flex gap-1">
                {chunkSegments.map((status, index) => (
                  <span
                    key={index}
                    role="listitem"
                    aria-label={chunkSegmentLabel(status, index + 1)}
                    title={chunkSegmentLabel(status, index + 1)}
                    className={`h-2.5 min-w-0 flex-1 rounded-[3px] ${chunkSegmentClass[status]}`}
                  />
                ))}
              </div>
            ) : (
              <div aria-hidden="true" className="h-2.5 rounded-[3px] bg-room-800/60" />
            )}
          </div>

          {audioUrl ? (
            <div
              data-testid="audio-player-container"
              className="flex items-center gap-3 rounded-xl border border-room-800 bg-room-950/60 px-3 py-2"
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

              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? t('pauseAudio') : t('playAudio')}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-300 text-room-950 transition-colors hover:bg-violet-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                )}
              </button>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-room-200">
                    {speakerCount === 1 ? t('audioResultTitleSingle') : t('audioResultTitle')}{lastTurnCount ? ` · ${lastTurnCount} turns` : ''}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-room-400">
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
                  className="w-full cursor-pointer rounded-full bg-room-800 accent-violet-300"
                />
              </div>
            </div>
          ) : isGenerating ? (
            <div className="flex min-h-[60px] items-center gap-3 rounded-xl border border-room-800 bg-room-950/60 px-3.5 py-2">
              <Loader2 className="w-5 h-5 shrink-0 animate-spin text-violet-300" aria-hidden="true" />
              <p className="text-xs text-room-300">{t('generating')}</p>
            </div>
          ) : (
            <div className="flex min-h-[60px] items-center gap-3 rounded-xl border border-dashed border-room-700/80 px-3.5 py-2">
              <AudioLines className="w-5 h-5 shrink-0 text-room-500" aria-hidden="true" />
              <p className="text-xs leading-snug text-room-500">{t('noAudioEmpty')}</p>
            </div>
          )}

          <div className="grid grid-cols-[auto_minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-1">
            <label htmlFor="global-speed" className="whitespace-nowrap text-xs font-semibold text-room-200">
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
              className="w-full min-w-0 cursor-pointer rounded-full bg-room-800 accent-violet-300"
            />
            <output htmlFor="global-speed" className="text-right font-mono text-sm tabular-nums text-[#e8b84b]">
              {locale === 'id' ? speed.toFixed(2).replace('.', ',') : speed.toFixed(2)}x
            </output>
            <p className="col-span-3 text-[11px] leading-snug text-room-500">{t('speedHint')}</p>
            {isProcessingSpeed && (
              <p role="status" className="col-span-3 text-[11px] text-cyan-200">{t('speedProcessing')}</p>
            )}
          </div>

          {/* Finishing lokal — tiga sakelar deck, diproses dari audio mentah
              di memori; mengubahnya tidak pernah memanggil API. */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-room-200">{t('finishingLabel')}</span>
            {(
              [
                { key: 'normalize', label: t('finishingNormalize'), hint: t('finishingNormalizeHint') },
                { key: 'trimSilence', label: t('finishingTrim'), hint: t('finishingTrimHint') },
                { key: 'fade', label: t('finishingFade'), hint: t('finishingFadeHint') },
              ] as Array<{ key: keyof FinishingSettings; label: string; hint: string }>
            ).map(({ key, label, hint }) => (
              <button
                key={key}
                type="button"
                aria-pressed={finishing[key]}
                title={hint}
                onClick={() => onFinishingChange({ ...finishing, [key]: !finishing[key] })}
                className={`inline-flex min-h-[44px] lg:min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ${
                  finishing[key]
                    ? 'border-cyan-300/60 bg-cyan-300/10 text-cyan-100'
                    : 'border-room-700 bg-room-900 text-room-400 hover:text-room-200'
                }`}
              >
                {finishing[key] && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Kanan: download gabungan dan export per turn. Export per turn
            tidak bergantung pada audio hasil generate utuh; generate per
            turn jalan sendiri, tiap turn jadi file bernomor urut dalam ZIP. */}
        <div className="min-w-0 space-y-2.5 border-t border-room-800/70 pt-5 lg:border-t-0 lg:pl-5 lg:pt-0">
          {audioUrl && (
            <a
              href={audioUrl}
              download="dialoq-tts-output.wav"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-violet-300 px-4 py-2 text-sm font-bold text-room-950 transition-colors hover:bg-violet-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {t('downloadWav')}
            </a>
          )}

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-room-300">
              {t('perTurnExportTitle')}
            </h3>
            <p className="mt-1 text-[11px] leading-snug text-room-400">
              {t('perTurnExportDesc')}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleExportPerTurn()}
              disabled={isExporting || !hasApiKey || !canGenerate}
              className="inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-room-700 bg-room-800 px-4 py-2 text-sm font-semibold text-room-100 transition-colors hover:bg-room-700 disabled:cursor-not-allowed disabled:text-room-500 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                  <span className="min-w-0 leading-tight">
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
                  </span>
                </>
              ) : (
                <>
                  <FileArchive className="w-4 h-4 shrink-0 text-violet-300" aria-hidden="true" />
                  <span className="min-w-0 leading-tight">{t('perTurnExportButton')}</span>
                </>
              )}
            </button>

            {isExporting && (
              <button
                type="button"
                onClick={handleCancelExport}
                aria-label={t('perTurnExportCancelAria')}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-room-700 bg-room-800 px-3.5 py-2 text-sm font-semibold text-room-100 transition-colors hover:bg-room-700 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                {t('cancel')}
              </button>
            )}
          </div>

          {exportNotice && (
            <div
              role={exportNotice.kind === 'error' ? 'alert' : 'status'}
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs leading-relaxed ${
                exportNotice.kind === 'error'
                  ? 'border-rose-800/70 bg-rose-950/40 text-rose-200'
                  : exportNotice.kind === 'partial'
                    ? 'border-amber-800/50 bg-amber-950/30 text-amber-200'
                    : exportNotice.kind === 'success'
                      ? 'border-cyan-800/70 bg-cyan-950/40 text-cyan-100'
                      : 'border-room-700 bg-room-800/60 text-room-300'
              }`}
            >
              {exportNotice.kind === 'error' && (
                <AlertCircle
                  className="mt-0.5 w-4 h-4 shrink-0 text-rose-400"
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0">{exportNotice.text}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            aria-haspopup="dialog"
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-room-800 bg-room-900/70 px-4 py-2 text-sm font-semibold text-room-200 transition-colors hover:bg-room-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            <History className="h-4 w-4 text-cyan-200" aria-hidden="true" />
            {t('historyButton')}
          </button>
        </div>
      </div>

      {(!hasApiKey || errorMessage || noticeMessage) && (
        <div className="mt-3 space-y-2">
          {!hasApiKey && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-lg border border-amber-800/50 bg-amber-950/30 p-3 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="min-w-0 leading-relaxed">{t('noKeyBanner')}</span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 whitespace-nowrap text-violet-200 underline underline-offset-2 hover:text-violet-100"
              >
                {t('createApiKey')}
              </a>
            </div>
          )}

          {noticeMessage && (
            <div role="status" className="rounded-lg border border-cyan-800/70 bg-cyan-950/40 p-3 text-xs leading-relaxed text-cyan-100">
              {noticeMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-800/70 bg-rose-950/40 p-3.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span className="min-w-0 leading-relaxed">{errorMessage}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
