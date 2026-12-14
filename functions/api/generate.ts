import { GoogleGenAI } from '@google/genai';
import { PREBUILT_VOICES } from '../../src/utils/transcriptParser';
import type { Locale } from '../../src/utils/i18n';

/**
 * CATATAN DEPLOY: `_worker.js` di luar repo (Direct Upload) adalah
 * reimplementasi manual file ini. Setiap perubahan perilaku di sini
 * (pengaman method/origin/content-type/body, validasi voice, pesan ID/EN,
 * sanitasi error) WAJIB di-port ke `_worker.js` saat
 * deploy, kalau tidak situs live dan fungsi ini akan berperilaku beda.
 */

export interface EventContext<
  Env = unknown,
  P extends string = string,
  Data = Record<string, unknown>,
> {
  request: Request;
  functionPath: string;
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException: () => void;
  next: (input?: Request | string, init?: RequestInit) => Promise<Response>;
  env: Env;
  params: Record<P, string | string[]>;
  data: Data;
}

export type PagesFunction<
  Env = unknown,
  P extends string = string,
  Data = Record<string, unknown>,
> = (context: EventContext<Env, P, Data>) => Response | Promise<Response>;

type SpeakerId = 'Speaker 1' | 'Speaker 2' | 'Speaker 3';

/** Client mengirim chunk <=3.500 karakter; server memberi sedikit ruang overhead. */
export const REQUEST_MAX_SPOKEN_CHARS = 4000;

/**
 * Privasi BYOK: API key berjalan dari browser -> Pages Function ini ->
 * Google, hanya untuk request yang sedang diproses. Key TIDAK disimpan,
 * TIDAK di-log (file ini memang tidak punya logging sama sekali), dan tidak
 * pernah dimasukkan ke pesan error.
 *
 * Rate limit: repo ini TIDAK punya KV/Durable Object/konfigurasi Cloudflare,
 * jadi kode ini sengaja tidak berpura-pura punya rate limit tahan lama —
 * penghitung di memori isolate tidak berarti apa-apa di edge (isolate
 * berganti dan tersebar). Rate limit sungguhan dipasang di Cloudflare
 * dashboard (WAF rate limiting rule pada zona domain sendiri) atau lewat
 * binding KV/rate-limiting. Pengaman dari repo adalah batas body/karakter,
 * cek Origin, dan validasi di bawah.
 */

/**
 * Pesan error server ID/EN. Client mengirim header `x-dialoq-locale: id|en`
 * (lihat src/utils/generateAudio.ts); nilai lain / header hilang -> 'id'.
 * Kamus ini tinggal di server, bukan src/utils/i18n.ts, supaya fungsi edge
 * tidak ikut memuat seluruh string UI.
 */
const ERROR_MESSAGES = {
  id: {
    methodNotAllowed: 'Metode tidak diizinkan. Endpoint ini hanya menerima POST.',
    crossOrigin: 'Permintaan lintas-origin ditolak.',
    unsupportedMediaType: 'Content-Type harus application/json.',
    bodyTooLarge: 'Body permintaan terlalu besar. Pecah naskah menjadi bagian yang lebih kecil.',
    invalidJson: 'Format body JSON tidak valid.',
    missingApiKey:
      'Unauthorized: Gemini API key wajib diisi. Masukkan API key Anda di bilah atas terlebih dahulu.',
    invalidApiKey:
      'Unauthorized (401): Gemini API key tidak valid atau tidak memiliki izin. Periksa kembali key Anda di aistudio.google.com/apikey.',
    noTurns: 'Minimal satu baris dialog Speaker 1, Speaker 2, atau Speaker 3 diperlukan.',
    noValidTurns: 'Tidak ada turn valid setelah validasi teks dan metadata speaker.',
    noAudio: 'Model tidak mengembalikan data audio. Periksa format transcript atau coba ulang.',
    upstreamInvalid:
      'Permintaan tidak valid. Periksa kembali naskah dan pengaturan voice, lalu coba lagi.',
    modelNotFound: 'Model TTS tidak ditemukan di layanan Gemini. Coba lagi nanti.',
    quota: 'Batas penggunaan API Gemini tercapai. Tunggu sebentar lalu coba lagi.',
    upstreamTimeout: 'Layanan Gemini terlalu lama merespons (timeout). Coba lagi beberapa saat lagi.',
    upstreamDown: 'Layanan Gemini sedang bermasalah. Coba lagi beberapa saat lagi.',
    upstreamGeneric: 'Terjadi kesalahan saat memanggil layanan Gemini 3.8 Flash TTS.',
  },
  en: {
    methodNotAllowed: 'Method not allowed. This endpoint only accepts POST.',
    crossOrigin: 'Cross-origin requests are rejected.',
    unsupportedMediaType: 'Content-Type must be application/json.',
    bodyTooLarge: 'Request body is too large. Split the script into smaller parts.',
    invalidJson: 'The JSON body is not valid.',
    missingApiKey:
      'Unauthorized: a Gemini API key is required. Enter your API key in the top bar first.',
    invalidApiKey:
      'Unauthorized (401): the Gemini API key is invalid or lacks permission. Check your key again at aistudio.google.com/apikey.',
    noTurns: 'At least one Speaker 1, Speaker 2, or Speaker 3 dialogue line is required.',
    noValidTurns: 'No valid turns remained after validating the text and speaker metadata.',
    noAudio: 'The model returned no audio data. Check the transcript format or try again.',
    upstreamInvalid:
      'The request is not valid. Check the script and voice settings, then try again.',
    modelNotFound: 'The TTS model was not found on the Gemini service. Please try again later.',
    quota: 'The Gemini API usage limit was reached. Wait a moment, then try again.',
    upstreamTimeout: 'The Gemini service took too long to respond (timeout). Please try again shortly.',
    upstreamDown: 'The Gemini service is having problems. Please try again shortly.',
    upstreamGeneric: 'Something went wrong while calling the Gemini 3.8 Flash TTS service.',
  },
} as const;

export function requestLocale(request: Request): Locale {
  return request.headers.get('x-dialoq-locale')?.trim().toLowerCase() === 'en'
    ? 'en'
    : 'id';
}

/**
 * Batas body mentah: 256 KiB. Hitungan payload sah maksimum: teks ucapan
 * <=4.000 karakter (REQUEST_MAX_SPOKEN_CHARS; UTF-8 terburuk ~16 KB, escape
 * JSON pun tetap di bawah ~24 KB), tetapi kasus ekstrem yang masih sah
 * adalah ribuan turn sangat pendek yang masing-masing mengulang style
 * speaker (~40 karakter) + overhead JSON per turn — itu bisa mendekati
 * ~190 KB. 256 KiB menampung kasus ekstrem itu dengan longgar, tapi tetap
 * tegas menolak body raksasa sebelum di-parse.
 */
export const REQUEST_MAX_BODY_BYTES = 256 * 1024;

/**
 * Cek same-origin. Keputusan sadar:
 * - Header Origin ADA: host-nya (termasuk port) harus sama persis dengan
 *   host request, kalau tidak -> tolak. Origin rusak / "null" juga ditolak.
 *   Ini jalan di produksi dan preview *.pages.dev (fetch same-origin selalu
 *   cocok), wrangler, dan dev Vite — proxy dev di vite.config.ts membangun
 *   URL request dari `req.headers.host` yang sama dengan host yang dilihat
 *   browser, jadi Origin dan host tidak pernah beda di dev.
 * - Header Origin TIDAK ADA: diizinkan. Browser selalu mengirim Origin pada
 *   POST fetch, jadi yang tanpa Origin adalah alat non-browser (curl, tes).
 *   Endpoint ini BYOK tanpa cookie/kredensial ambient — pemanggil harus
 *   menyertakan API key-nya sendiri — jadi tidak ada permukaan CSRF yang
 *   dilindungi dengan menolak request tanpa Origin.
 */
export function isCrossOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== new URL(request.url).host;
  } catch {
    return true;
  }
}

/**
 * Membaca body dengan batas byte yang ditegakkan saat streaming (bukan
 * percaya Content-Length, yang bisa bohong / tidak ada pada chunked).
 * Mengembalikan null bila body melewati batas.
 */
async function readBodyWithLimit(request: Request): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > REQUEST_MAX_BODY_BYTES) {
    return null;
  }
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > REQUEST_MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export function getRequestLimitError(
  turns: Array<{ text: string }>,
  locale: Locale = 'id'
): string | null {
  const count = turns.reduce((sum, turn) => sum + turn.text.length, 0) + Math.max(0, turns.length - 1);
  if (count <= REQUEST_MAX_SPOKEN_CHARS) return null;
  return locale === 'en'
    ? `One request exceeds the limit of ${REQUEST_MAX_SPOKEN_CHARS} spoken-text characters. Split the script into smaller parts.`
    : `Satu request melebihi batas ${REQUEST_MAX_SPOKEN_CHARS} karakter teks ucapan. Pecah naskah menjadi bagian yang lebih kecil.`;
}

const SPEAKER_DEFAULT_VOICES: Record<SpeakerId, string> = {
  'Speaker 1': 'Puck',
  'Speaker 2': 'Leda',
  'Speaker 3': 'Charon',
};

interface IncomingTurn {
  text: string;
  speechMetadata: {
    speaker: SpeakerId;
    style?: string;
  };
}

interface IncomingSpeakerConfig {
  speaker: SpeakerId;
  voiceName: string;
}

interface TtsRequestBody {
  turns?: IncomingTurn[];
  speakers?: IncomingSpeakerConfig[];
}

/**
 * Membangun `speakerVoiceConfigs` untuk multiSpeakerVoiceConfig secara
 * generik: hanya speaker yang benar-benar muncul di turn yang dikirim,
 * dengan voice pilihan user atau default per speaker. Nambah speaker ke-4
 * nanti tinggal tambah entri di SPEAKER_DEFAULT_VOICES.
 */
export function buildSpeakerVoiceConfigs(
  speakers: IncomingSpeakerConfig[],
  usedSpeakers: SpeakerId[]
): Array<{
  speaker: SpeakerId;
  voiceConfig: { prebuiltVoiceConfig: { voiceName: string } };
}> {
  const voiceBySpeaker = new Map<SpeakerId, string>(
    speakers
      .filter((s) => s && typeof s.voiceName === 'string' && s.voiceName.trim())
      .map((s) => [s.speaker, s.voiceName.trim()])
  );

  return usedSpeakers.map((speaker) => ({
    speaker,
    voiceConfig: {
      prebuiltVoiceConfig: {
        voiceName: voiceBySpeaker.get(speaker) ?? SPEAKER_DEFAULT_VOICES[speaker],
      },
    },
  }));
}

/**
 * Turn yang sudah divalidasi & dibersihkan — bentuk ini yang dipakai
 * planTtsRequest untuk menentukan mode request.
 */
export interface SanitizedTurn {
  text: string;
  speechMetadata: {
    speaker: SpeakerId;
    style?: string;
  };
}

/**
 * Menggabungkan turn berurutan dari speaker yang sama (pertahanan lapis
 * kedua — client baru sudah menggabung di parser, tapi client lama/cache
 * atau pemanggil API langsung masih bisa mengirim turn berurutan).
 * Aturan gabung & style sama seperti client: teks digabung dengan spasi,
 * style custom pertama yang tidak kosong yang dipakai.
 */
export function mergeConsecutiveSameSpeakerTurns(
  turns: SanitizedTurn[]
): SanitizedTurn[] {
  if (turns.length <= 1) {
    return turns.map((turn) => ({
      text: turn.text,
      speechMetadata: { ...turn.speechMetadata },
    }));
  }

  const merged: SanitizedTurn[] = [];
  let current: SanitizedTurn | null = null;

  for (const turn of turns) {
    if (current && current.speechMetadata.speaker === turn.speechMetadata.speaker) {
      // Anotasi eksplisit: tanpa ini tsc gagal inferensi sirkular (TS7022)
      // karena `current` ditugaskan ulang di loop yang sama.
      const style: string | undefined = (current.speechMetadata.style ?? '').trim()
        ? current.speechMetadata.style
        : turn.speechMetadata.style;
      current = {
        text: `${current.text} ${turn.text}`,
        speechMetadata: {
          speaker: current.speechMetadata.speaker,
          ...(style ? { style } : {}),
        },
      };
    } else {
      if (current) merged.push(current);
      current = {
        text: turn.text,
        speechMetadata: { ...turn.speechMetadata },
      };
    }
  }
  if (current) merged.push(current);
  return merged;
}

/** Nama voice dari pemanggil dipotong sebelum dipantulkan ke pesan error. */
function unknownVoiceError(voice: string, locale: Locale): string {
  const shown = voice.length > 64 ? `${voice.slice(0, 64)}…` : voice;
  return locale === 'en'
    ? `Voice "${shown}" is not recognized. Choose a voice from the Dialoq Studio catalog.`
    : `Voice "${shown}" tidak dikenal. Pilih voice dari katalog Dialoq Studio.`;
}

export type TtsRequestMode = 'single' | 'multi';

export interface PlannedTtsRequest {
  mode: TtsRequestMode;
  /** Parts siap kirim ke generateContent (mode single: tanpa field speaker). */
  parts: Array<{
    text: string;
    speechMetadata?: { speaker?: SpeakerId; style?: string };
  }>;
  speechConfig: {
    voiceConfig?: { prebuiltVoiceConfig: { voiceName: string } };
    multiSpeakerVoiceConfig?: {
      speakerVoiceConfigs: Array<{
        speaker: SpeakerId;
        voiceConfig: { prebuiltVoiceConfig: { voiceName: string } };
      }>;
    };
  };
}

/**
 * Menentukan mode request dari turn yang sudah digabung:
 * - 1 speaker -> mode single (speechConfig.voiceConfig). multiSpeakerVoiceConfig
 *   mengharuskan TEPAT 2 speaker (dokumen resmi Gemini: "Multi-speaker
 *   requests require exactly two speakers"), jadi naskah satu speaker
 *   TIDAK BOLEH dikirim lewat mode multi.
 * - 2 speaker -> mode multi seperti semula.
 * - >2 speaker -> error, tanpa panggilan API (maksimal 2 speaker per
 *   generate gabungan; 3 speaker tetap bisa lewat export per turn).
 */
export function planTtsRequest(
  turns: SanitizedTurn[],
  speakers: IncomingSpeakerConfig[],
  locale: Locale = 'id'
): { plan: PlannedTtsRequest | null; error: string | null } {
  const merged = mergeConsecutiveSameSpeakerTurns(turns);
  const usedSpeakers = Array.from(
    new Set(merged.map((t) => t.speechMetadata.speaker))
  );

  if (usedSpeakers.length > 2) {
    return {
      plan: null,
      error:
        locale === 'en'
          ? `Combined generation supports at most 2 speakers. This script uses ${usedSpeakers.length} speakers — use at most 2 speakers, or use Export Per Turn for 3 speakers.`
          : `Generate gabungan hanya mendukung maksimal 2 speaker. Naskah ini memakai ${usedSpeakers.length} speaker — pakai maksimal 2 speaker, atau gunakan Export Per Turn untuk 3 speaker.`,
    };
  }

  if (usedSpeakers.length === 1) {
    const configs = buildSpeakerVoiceConfigs(speakers, usedSpeakers);
    const unknownVoice = findUnknownVoice(configs);
    if (unknownVoice !== null) {
      return {
        plan: null,
        error: unknownVoiceError(unknownVoice, locale),
      };
    }
    return {
      plan: {
        mode: 'single',
        parts: merged.map((turn) => ({
          text: turn.text,
          ...(turn.speechMetadata.style
            ? { speechMetadata: { style: turn.speechMetadata.style } }
            : {}),
        })),
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: configs[0].voiceConfig.prebuiltVoiceConfig.voiceName,
            },
          },
        },
      },
      error: null,
    };
  }

  const speakerVoiceConfigs = buildSpeakerVoiceConfigs(speakers, usedSpeakers);
  const unknownVoice = findUnknownVoice(speakerVoiceConfigs);
  if (unknownVoice !== null) {
    return {
      plan: null,
      error: unknownVoiceError(unknownVoice, locale),
    };
  }

  return {
    plan: {
      mode: 'multi',
      parts: merged.map((turn) => ({
        text: turn.text,
        speechMetadata: {
          speaker: turn.speechMetadata.speaker,
          ...(turn.speechMetadata.style ? { style: turn.speechMetadata.style } : {}),
        },
      })),
      speechConfig: {
        multiSpeakerVoiceConfig: { speakerVoiceConfigs },
      },
    },
    error: null,
  };
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

function isInvalidKeyError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string };
  const status = typeof errObj?.status === 'number' ? errObj.status : undefined;
  const message = typeof errObj?.message === 'string' ? errObj.message : '';

  if (status === 401 || status === 403) {
    return true;
  }

  return /API_KEY_INVALID|API key not valid|invalid api key|UNAUTHENTICATED|PERMISSION_DENIED/i.test(
    message
  );
}

/**
 * Katalog voice yang dikenal server — satu-satunya sumber kebenaran adalah
 * PREBUILT_VOICES di src/utils/transcriptParser.ts (30 voice). Voice di
 * luar katalog ditolak 400 sebelum request diteruskan ke Gemini, supaya
 * typo / voice hasil karangan tidak lolos diam-diam.
 */
export function findUnknownVoice(
  configs: Array<{
    speaker: SpeakerId;
    voiceConfig: { prebuiltVoiceConfig: { voiceName: string } };
  }>
): string | null {
  const known = new Set(PREBUILT_VOICES.map((v) => v.name));
  for (const config of configs) {
    const name = config?.voiceConfig?.prebuiltVoiceConfig?.voiceName;
    if (typeof name !== 'string' || !known.has(name)) {
      return typeof name === 'string' ? name : '';
    }
  }
  return null;
}

/**
 * Memetakan error mentah dari layanan Gemini ke pesan generik yang aman
 * dikirim ke client. Pesan asli Google TIDAK PERNAH diteruskan apa adanya —
 * pesan itu bisa berisi detail internal, potongan key, atau teks yang
 * membingungkan user. Klasifikasi key-invalid tetap ditangani terpisah
 * (isInvalidKeyError) sebelum fungsi ini dipanggil.
 */
export function sanitizeUpstreamError(
  error: unknown,
  locale: Locale = 'id'
): {
  status: number;
  message: string;
} {
  const messages = ERROR_MESSAGES[locale];
  const errObj = error as { status?: number; message?: string; name?: string };
  const rawStatus =
    typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
      ? errObj.status
      : undefined;
  // Pesan/nama mentah hanya dipakai untuk KLASIFIKASI, tidak pernah diteruskan.
  const looksLikeTimeout =
    rawStatus === 408 ||
    rawStatus === 504 ||
    errObj?.name === 'AbortError' ||
    errObj?.name === 'TimeoutError' ||
    /timed out|timeout|DEADLINE_EXCEEDED/i.test(
      typeof errObj?.message === 'string' ? errObj.message : ''
    );
  if (looksLikeTimeout) {
    return { status: 504, message: messages.upstreamTimeout };
  }

  const status = rawStatus ?? 500;
  switch (status) {
    case 400:
      return { status, message: messages.upstreamInvalid };
    case 404:
      return { status, message: messages.modelNotFound };
    case 429:
      return { status, message: messages.quota };
    default:
      return status >= 500
        ? { status, message: messages.upstreamDown }
        : { status, message: messages.upstreamGeneric };
  }
}

/**
 * Satu pintu pemetaan error upstream -> {status, message} aman + dwibahasa:
 * key tidak valid dulu (401), sisanya sanitizeUpstreamError.
 */
export function mapUpstreamError(
  error: unknown,
  locale: Locale = 'id'
): { status: number; message: string } {
  if (isInvalidKeyError(error)) {
    return { status: 401, message: ERROR_MESSAGES[locale].invalidApiKey };
  }
  return sanitizeUpstreamError(error, locale);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function ensureWavBytes(
  rawBytes: Uint8Array,
  mimeType?: string
): { bytes: Uint8Array; mimeType: string } {
  // Check for "RIFF" (0x52 0x49 0x46 0x46) and "WAVE" (0x57 0x41 0x56 0x45)
  const hasRiffHeader =
    rawBytes.length >= 12 &&
    rawBytes[0] === 0x52 &&
    rawBytes[1] === 0x49 &&
    rawBytes[2] === 0x46 &&
    rawBytes[3] === 0x46 &&
    rawBytes[8] === 0x57 &&
    rawBytes[9] === 0x41 &&
    rawBytes[10] === 0x56 &&
    rawBytes[11] === 0x45;

  if (hasRiffHeader) {
    return { bytes: rawBytes, mimeType: 'audio/wav' };
  }

  if (!mimeType || mimeType.includes('l16') || mimeType.includes('pcm') || mimeType.includes('wav')) {
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = rawBytes.length;

    const wavBytes = new Uint8Array(44 + dataSize);
    const view = new DataView(wavBytes.buffer);

    // "RIFF"
    wavBytes.set([0x52, 0x49, 0x46, 0x46], 0);
    view.setUint32(4, 36 + dataSize, true);
    // "WAVE"
    wavBytes.set([0x57, 0x41, 0x56, 0x45], 8);
    // "fmt "
    wavBytes.set([0x66, 0x6d, 0x74, 0x20], 12);
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    // "data"
    wavBytes.set([0x64, 0x61, 0x74, 0x61], 36);
    view.setUint32(40, dataSize, true);
    wavBytes.set(rawBytes, 44);

    return { bytes: wavBytes, mimeType: 'audio/wav' };
  }

  return { bytes: rawBytes, mimeType };
}

export const onRequestPost: PagesFunction = async (context) => {
  const locale = requestLocale(context.request);
  const messages = ERROR_MESSAGES[locale];
  try {
    // Cloudflare Pages hanya merutekan POST ke onRequestPost, tapi cek ini
    // membuat kontraknya eksplisit dan teruji (proxy dev pun memanggil
    // handler ini langsung).
    if (context.request.method !== 'POST') {
      return jsonResponse({ error: messages.methodNotAllowed }, 405, {
        Allow: 'POST',
      });
    }

    if (isCrossOriginRequest(context.request)) {
      return jsonResponse({ error: messages.crossOrigin }, 403);
    }

    const contentType = context.request.headers.get('content-type') ?? '';
    if (!/^application\/json\s*(;|$)/i.test(contentType.trim())) {
      return jsonResponse({ error: messages.unsupportedMediaType }, 415);
    }

    const rawBody = await readBodyWithLimit(context.request);
    if (rawBody === null) {
      return jsonResponse({ error: messages.bodyTooLarge }, 413);
    }

    let body: TtsRequestBody;
    try {
      const parsed: unknown = JSON.parse(new TextDecoder().decode(rawBody));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ error: messages.invalidJson }, 400);
      }
      body = parsed as TtsRequestBody;
    } catch {
      return jsonResponse({ error: messages.invalidJson }, 400);
    }

    // API key HANYA dari header — key di body JSON tidak diterima lagi,
    // supaya key tidak ikut terbawa di payload yang mungkin di-log alat lain.
    const apiKey = context.request.headers.get('x-gemini-api-key')?.trim();
    if (!apiKey) {
      return jsonResponse({ error: messages.missingApiKey }, 401);
    }

    // speechMetadata and multiSpeakerVoiceConfig require v1beta on @google/genai >= 3.0.0
    const ttsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const turns = Array.isArray(body.turns) ? body.turns : [];
    const speakers = Array.isArray(body.speakers) ? body.speakers : [];

    if (turns.length === 0) {
      return jsonResponse({ error: messages.noTurns }, 400);
    }

    const sanitizedTurns = turns
      .filter(
        (turn) =>
          turn &&
          typeof turn.text === 'string' &&
          turn.text.trim().length > 0 &&
          (turn.speechMetadata?.speaker === 'Speaker 1' ||
            turn.speechMetadata?.speaker === 'Speaker 2' ||
            turn.speechMetadata?.speaker === 'Speaker 3')
      )
      .map((turn) => ({
        text: turn.text.trim(),
        speechMetadata: {
          speaker: turn.speechMetadata.speaker,
          ...(typeof turn.speechMetadata.style === 'string' &&
          turn.speechMetadata.style.trim().length > 0
            ? { style: turn.speechMetadata.style.trim() }
            : {}),
        },
      }));

    if (sanitizedTurns.length === 0) {
      return jsonResponse({ error: messages.noValidTurns }, 400);
    }

    const requestLimitError = getRequestLimitError(sanitizedTurns, locale);
    if (requestLimitError) {
      return jsonResponse({ error: requestLimitError }, 400);
    }

    // Tentukan mode single/multi + validasi voice SEBELUM memanggil Gemini.
    // planTtsRequest menggabung turn berurutan speaker sama, memakai mode
    // single bila hanya 1 speaker, dan menolak >2 speaker dengan pesan jelas.
    const { plan, error: planError } = planTtsRequest(sanitizedTurns, speakers, locale);
    if (planError || !plan) {
      return jsonResponse({ error: planError ?? messages.noValidTurns }, 400);
    }

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-tts',
      contents: [
        {
          role: 'user',
          parts: plan.parts,
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: plan.speechConfig,
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const audioPart = parts.find((part) => Boolean(part.inlineData?.data));
    const base64Raw = audioPart?.inlineData?.data;

    if (!base64Raw) {
      return jsonResponse({ error: messages.noAudio }, 502);
    }

    const rawBytes = base64ToUint8Array(base64Raw);
    const { bytes: wavBytes, mimeType } = ensureWavBytes(
      rawBytes,
      audioPart?.inlineData?.mimeType
    );

    return jsonResponse({
      audioBase64: uint8ArrayToBase64(wavBytes),
      mimeType,
      turnCount: plan.parts.length,
      byteLength: wavBytes.length,
    });
  } catch (error: unknown) {
    const { status, message } = mapUpstreamError(error, locale);
    return jsonResponse({ error: message }, status);
  }
};
