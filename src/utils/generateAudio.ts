import { formatMessage, STRINGS, type Locale } from './i18n';
import type { TtsGenerateRequest } from './transcriptParser';

/** Batas waktu satu request generate (ms). Lewat dari ini request di-abort. */
export const GENERATE_TIMEOUT_MS = 120_000;

export interface GeneratedAudioResult {
  audioBase64: string;
  mimeType: string;
  turnCount: number;
}

interface GenerateResponseBody {
  audioBase64?: string;
  mimeType?: string;
  turnCount?: number;
  error?: string;
}

/**
 * Memanggil endpoint TTS server (`/api/generate`) dengan sinyal abort dari
 * pemanggil. Fungsi ini murni fetch + parsing respons — timeout dan tombol
 * Batal diurus pemanggil lewat AbortController, supaya bisa diuji tanpa
 * browser (stub fetch + abort controller).
 *
 * Melempar Error dengan pesan yang sudah ramah user bila server mengembalikan
 * error, dan meneruskan DOMException AbortError apa adanya bila dibatalkan.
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
    data = (await response.json()) as GenerateResponseBody;
  } catch {
    // Respons bukan JSON — jatuh ke pesan error berdasarkan status di bawah.
  }

  if (!response.ok || !data.audioBase64) {
    throw new Error(
      data.error ||
        formatMessage(STRINGS[locale].errorGenerateFailed, {
          status: response.status,
        })
    );
  }

  return {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || 'audio/wav',
    turnCount: data.turnCount ?? payload.turns.length,
  };
}
