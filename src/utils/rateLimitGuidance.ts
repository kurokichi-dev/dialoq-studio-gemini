import type { StoredRateLimit } from './audioStore';
import type { RateLimitInfo, RateLimitKind } from './generateAudio';
import type { GenerationMode } from './generationMode';
import { formatCount, formatMessage, STRINGS, type Locale } from './i18n';

/**
 * Panduan 429 murni (tanpa DOM/React/network): mengubah metadata batas
 * kuota yang sudah disanitasi server menjadi keadaan yang aman disimpan
 * di titik resume, hitungan mundur, dan teks panduan dua bahasa.
 *
 * Prinsipnya: hanya katakan yang benar-benar diketahui. Batas tier tidak
 * pernah dikarang, nilai kuota hanya tampil bila Google menyebutnya
 * (tanpa menebak satuannya), dan reset tengah malam Pasifik hanya
 * dikaitkan dengan batas request per hari (RPD) sesuai dokumentasi
 * resmi Google — bukan dengan batas token.
 */

/** Halaman batas kuota resmi Google AI Studio. */
export const AI_STUDIO_RATE_LIMIT_URL =
  'https://aistudio.google.com/rate-limit?timeRange=last-28-days';

/**
 * Keadaan 429 yang disimpan bersama titik resume. `retryAt` hanya ada
 * bila Google memberi waktu tunggu; tanpa itu UI jujur bilang tidak ada
 * waktu pasti, bukan mengarang hitungan mundur.
 */
export function toStoredRateLimit(info: RateLimitInfo, now: number): StoredRateLimit {
  return {
    kind: info.kind,
    ...(info.retryAfterSeconds !== undefined
      ? {
          retryAfterSeconds: info.retryAfterSeconds,
          retryAt: now + info.retryAfterSeconds * 1000,
        }
      : {}),
    ...(info.quotaLimit !== undefined ? { quotaLimit: info.quotaLimit } : {}),
  };
}

/** Detik tersisa sampai waktu yang disarankan Google, atau null bila tidak ada. */
export function rateLimitRemainingSeconds(
  rateLimit: StoredRateLimit,
  now: number
): number | null {
  if (rateLimit.retryAt === undefined) return null;
  return Math.max(0, Math.ceil((rateLimit.retryAt - now) / 1000));
}

/**
 * Generate/Lanjutkan ditahan hanya selama waktu tunggu pendek yang
 * benar-benar diberikan Google (per menit/token). Kuota harian tidak
 * mengunci tombol berjam-jam — key bisa saja diganti, dan panduannya
 * sudah menyebut resetnya — begitu juga batas tanpa rincian atau tanpa
 * waktu tunggu; panduannya yang meminta pengguna tidak menekannya
 * berulang-ulang.
 */
export function isRateLimitBlocking(rateLimit: StoredRateLimit, now: number): boolean {
  if (rateLimit.kind !== 'minute' && rateLimit.kind !== 'token') return false;
  return (rateLimitRemainingSeconds(rateLimit, now) ?? 0) > 0;
}

/** Hitungan mundur jam: `0:45`, `12:05`, `3:04:05` (jam boleh lewat 24). */
export function formatCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const tail = `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${tail}` : `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function rateLimitTitle(kind: RateLimitKind, locale: Locale): string {
  const strings = STRINGS[locale];
  return kind === 'minute'
    ? strings.rateLimitMinuteTitle
    : kind === 'day'
      ? strings.rateLimitDayTitle
      : kind === 'token'
        ? strings.rateLimitTokenTitle
        : strings.rateLimitUnknownTitle;
}

export interface RateLimitGuidance {
  title: string;
  /** Kalimat panduan yang diam: yang tersimpan, sebabnya, lalu batasnya. */
  messages: string[];
  /**
   * Hitungan mundur, terpisah dari `messages` supaya UI tidak menaruhnya
   * di daerah live yang diumumkan screen reader tiap detik.
   */
  retryMessage: string | null;
  remainingSeconds: number | null;
  blocksResume: boolean;
}

export function buildRateLimitGuidance(params: {
  rateLimit: StoredRateLimit;
  mode: GenerationMode;
  completedRequests: number;
  totalRequests: number;
  completedTurns: number;
  totalTurns: number;
  now: number;
  locale: Locale;
}): RateLimitGuidance {
  const { rateLimit, mode, now, locale } = params;
  const strings = STRINGS[locale];
  const remainingSeconds = rateLimitRemainingSeconds(rateLimit, now);
  const messages: string[] = [];

  messages.push(
    params.completedRequests > 0
      ? formatMessage(strings.rateLimitSaved, {
          done: params.completedRequests,
          total: params.totalRequests,
          turnsDone: params.completedTurns,
          turnsTotal: params.totalTurns,
        })
      : formatMessage(strings.rateLimitNoneSaved, {
          total: params.totalRequests,
          turnsTotal: params.totalTurns,
        })
  );

  if (rateLimit.kind === 'minute') {
    messages.push(
      remainingSeconds === null ? strings.rateLimitMinuteNoTime : strings.rateLimitMinute
    );
  } else if (rateLimit.kind === 'token') {
    messages.push(strings.rateLimitToken);
    // Mode Hemat bukan obat batas token: requestnya lebih sedikit, tetapi
    // naskah yang sama tetap memakai token yang mirip.
    if (mode === 'consistent') messages.push(strings.rateLimitTokenConsistentNote);
  } else if (rateLimit.kind === 'day') {
    messages.push(strings.rateLimitDay);
  } else {
    messages.push(strings.rateLimitUnknown);
  }

  const retryMessage =
    remainingSeconds === null
      ? null
      : remainingSeconds > 0
        ? formatMessage(strings.rateLimitRetryIn, {
            time: formatCountdown(remainingSeconds),
          })
        : strings.rateLimitRetryPassed;
  if (rateLimit.quotaLimit !== undefined) {
    // Tanpa satuan: metadata aman dari server tidak menyebut apakah angka
    // ini request, token, atau dimensi lain.
    messages.push(
      formatMessage(strings.rateLimitQuotaLimit, {
        limit: formatCount(rateLimit.quotaLimit, locale),
      })
    );
  }

  return {
    title: rateLimitTitle(rateLimit.kind, locale),
    messages,
    retryMessage,
    remainingSeconds,
    blocksResume: isRateLimitBlocking(rateLimit, now),
  };
}
