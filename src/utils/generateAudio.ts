import { formatMessage, STRINGS, type Locale } from './i18n';
import type { TtsGenerateRequest } from './transcriptParser';

/** Batas waktu satu request generate (ms). Lewat dari ini request di-abort. */
export const GENERATE_TIMEOUT_MS = 120_000;

export interface GeneratedAudioResult {
  audioBase64: string;
  mimeType: string;
  turnCount: number;
}

/**
 * Jenis batas Gemini yang tercapai pada error 429, sejauh yang bisa
 * disimpulkan server dari metadata aman Google:
 * - `minute`: request per menit (RPM),
 * - `day`: request per hari (RPD / daily),
 * - `token`: batas token (termasuk token per menit / TPM — dimensinya
 *   token, bukan jumlah request),
 * - `unknown`: 429 tanpa metadata yang cukup untuk diklasifikasikan.
 */
export type RateLimitKind = 'minute' | 'day' | 'token' | 'unknown';

/**
 * Metadata 429 yang aman ditampilkan. Server TIDAK pernah mengisi ini
 * dengan pesan mentah Google, quota ID, project ID, atau potongan key —
 * hanya jenis batas dan angka yang sudah divalidasi.
 */
export interface RateLimitInfo {
  kind: RateLimitKind;
  /** Detik tunggu yang disarankan Google (RetryInfo / Retry-After), bila diketahui. */
  retryAfterSeconds?: number;
  /** Nilai batas kuota yang jelas dari Google (quotaValue), bila diketahui. */
  quotaLimit?: number;
}

/**
 * Error HTTP/body dari `/api/generate`. Pemanggil yang menjalankan banyak
 * request berurutan (mode Consistent) memakai `status`/`rateLimit` untuk
 * berhenti bersih pada 429 dan memberi panduan, tanpa retry membabi buta.
 * AbortError dan error jaringan (tanpa status HTTP) TIDAK dibungkus kelas
 * ini — keduanya diteruskan apa adanya.
 */
export class GenerateAudioError extends Error {
  readonly status: number;
  readonly rateLimit?: RateLimitInfo;

  constructor(message: string, status: number, rateLimit?: RateLimitInfo) {
    super(message);
    this.name = 'GenerateAudioError';
    this.status = status;
    if (rateLimit) this.rateLimit = rateLimit;
    Object.setPrototypeOf(this, GenerateAudioError.prototype);
  }
}

interface GenerateResponseBody {
  audioBase64?: string;
  mimeType?: string;
  turnCount?: number;
  error?: string;
  rateLimit?: unknown;
}

/**
 * Plafon detik tunggu yang masih masuk akal (7 hari). Nilai di luar ini
 * dibuang, bukan di-clamp — menampilkan angka karangan lebih buruk
 * daripada tidak menampilkan apa-apa. Harus sama dengan batas server di
 * functions/api/generate.ts.
 */
const MAX_RETRY_AFTER_SECONDS = 7 * 24 * 60 * 60;

const RATE_LIMIT_KINDS: readonly RateLimitKind[] = [
  'minute',
  'day',
  'token',
  'unknown',
];

/**
 * Memvalidasi `rateLimit` dari body respons secara defensif, per field:
 * kind asing menjadi `unknown`, angka yang tidak masuk akal dibuang, dan
 * field tambahan apa pun (mis. sisa detail mentah) tidak diteruskan.
 * Metadata yang hilang/rusak total menghasilkan `{ kind: 'unknown' }`.
 */
function sanitizeRateLimitInfo(value: unknown): RateLimitInfo {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { kind: 'unknown' };
  }
  const raw = value as Record<string, unknown>;
  const kind = RATE_LIMIT_KINDS.includes(raw.kind as RateLimitKind)
    ? (raw.kind as RateLimitKind)
    : 'unknown';

  const info: RateLimitInfo = { kind };
  if (
    typeof raw.retryAfterSeconds === 'number' &&
    Number.isFinite(raw.retryAfterSeconds) &&
    raw.retryAfterSeconds >= 0 &&
    raw.retryAfterSeconds <= MAX_RETRY_AFTER_SECONDS
  ) {
    info.retryAfterSeconds = Math.ceil(raw.retryAfterSeconds);
  }
  if (
    typeof raw.quotaLimit === 'number' &&
    Number.isFinite(raw.quotaLimit) &&
    raw.quotaLimit > 0 &&
    raw.quotaLimit <= Number.MAX_SAFE_INTEGER
  ) {
    info.quotaLimit = raw.quotaLimit;
  }
  return info;
}

/**
 * Memanggil endpoint TTS server (`/api/generate`) dengan sinyal abort dari
 * pemanggil. Fungsi ini murni fetch + parsing respons — timeout dan tombol
 * Batal diurus pemanggil lewat AbortController, supaya bisa diuji tanpa
 * browser (stub fetch + abort controller).
 *
 * Melempar GenerateAudioError (pesan sudah ramah user, plus `status` dan —
 * khusus 429 — `rateLimit` yang sudah disanitasi) bila server
 * mengembalikan error atau body tanpa audio, dan meneruskan AbortError
 * apa adanya bila dibatalkan.
 */
export async function requestGenerateAudio(
  payload: TtsGenerateRequest,
  apiKey: string,
  signal: AbortSignal,
  locale: Locale = 'id'
): Promise<GeneratedAudioResult> {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': apiKey,
      // Server memakai ini untuk bahasa pesan error (default id di server).
      'x-dialoq-locale': locale,
    },
    body: JSON.stringify(payload),
    signal,
  });

  let data: GenerateResponseBody = {};
  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      data = parsed as GenerateResponseBody;
    }
  } catch (error) {
    // Abort di tengah pembacaan body tetap AbortError, bukan error HTTP.
    if ((error as { name?: string } | null)?.name === 'AbortError') {
      throw error;
    }
    // Respons bukan JSON — jatuh ke pesan error berdasarkan status di bawah.
  }

  if (!response.ok || !data.audioBase64) {
    const serverMessage =
      typeof data.error === 'string' && data.error.trim() ? data.error : null;
    throw new GenerateAudioError(
      serverMessage ||
        formatMessage(STRINGS[locale].errorGenerateFailed, {
          status: response.status,
        }),
      response.status,
      // rateLimit hanya bermakna pada 429; di status lain diabaikan
      // walaupun body kebetulan membawanya. 429 tanpa metadata yang
      // valid tetap membawa { kind: 'unknown' } supaya pemanggil tidak
      // perlu membedakan "tidak ada info" dari "bukan 429".
      response.status === 429 ? sanitizeRateLimitInfo(data.rateLimit) : undefined
    );
  }

  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || 'audio/wav',
    turnCount: data.turnCount ?? payload.turns.length,
  };
}
