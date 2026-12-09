import { GoogleGenAI } from '@google/genai';
import { PREBUILT_VOICES } from '../../src/utils/transcriptParser';

/**
 * CATATAN DEPLOY: `_worker.js` di luar repo (Direct Upload) adalah
 * reimplementasi manual file ini. Setiap perubahan perilaku di sini
 * (validasi voice, sanitasi error) WAJIB di-port ke `_worker.js` saat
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
  apiKey?: string;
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

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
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
export function sanitizeUpstreamError(error: unknown): {
  status: number;
  message: string;
} {
  const errObj = error as { status?: number; message?: string };
  const status =
    typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
      ? errObj.status
      : 500;

  switch (status) {
    case 400:
      return {
        status,
        message:
          'Permintaan tidak valid. Periksa kembali naskah dan pengaturan voice, lalu coba lagi.',
      };
    case 404:
      return {
        status,
        message: 'Model TTS tidak ditemukan di layanan Gemini. Coba lagi nanti.',
      };
    case 429:
      return {
        status,
        message: 'Batas penggunaan API Gemini tercapai. Tunggu sebentar lalu coba lagi.',
      };
    default:
      if (status >= 500) {
        return {
          status,
          message: 'Layanan Gemini sedang bermasalah. Coba lagi beberapa saat lagi.',
        };
      }
      return {
        status,
        message: 'Terjadi kesalahan saat memanggil layanan Gemini 3.8 Flash TTS.',
      };
  }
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
  try {
    let body: TtsRequestBody = {};
    try {
      body = (await context.request.json()) as TtsRequestBody;
    } catch {
      return jsonResponse({ error: 'Format body JSON tidak valid.' }, 400);
    }

    const headerApiKey = context.request.headers.get('x-gemini-api-key')?.trim();
    const bodyApiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
    const apiKey = headerApiKey || bodyApiKey;

    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Unauthorized: Gemini API key wajib diisi. Masukkan API key Anda di bilah atas terlebih dahulu.',
        },
        401
      );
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
      return jsonResponse(
        { error: 'Minimal satu baris dialog Speaker 1, Speaker 2, atau Speaker 3 diperlukan.' },
        400
      );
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
      return jsonResponse(
        { error: 'Tidak ada turn valid setelah validasi teks dan metadata speaker.' },
        400
      );
    }

    const usedSpeakers = Array.from(
      new Set(sanitizedTurns.map((t) => t.speechMetadata.speaker))
    );
    const speakerVoiceConfigs = buildSpeakerVoiceConfigs(speakers, usedSpeakers);

    // Tolak voice di luar katalog 30 voice sebelum memanggil Gemini.
    const unknownVoice = findUnknownVoice(speakerVoiceConfigs);
    if (unknownVoice !== null) {
      return jsonResponse(
        {
          error: `Voice "${unknownVoice}" tidak dikenal. Pilih voice dari katalog Dialoq Studio.`,
        },
        400
      );
    }

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-tts',
      contents: [
        {
          role: 'user',
          parts: sanitizedTurns,
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs,
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const audioPart = parts.find((part) => Boolean(part.inlineData?.data));
    const base64Raw = audioPart?.inlineData?.data;

    if (!base64Raw) {
      return jsonResponse(
        {
          error:
            'Model tidak mengembalikan data audio. Periksa format transcript atau coba ulang.',
        },
        502
      );
    }

    const rawBytes = base64ToUint8Array(base64Raw);
    const { bytes: wavBytes, mimeType } = ensureWavBytes(
      rawBytes,
      audioPart?.inlineData?.mimeType
    );

    return jsonResponse({
      audioBase64: uint8ArrayToBase64(wavBytes),
      mimeType,
      turnCount: sanitizedTurns.length,
      byteLength: wavBytes.length,
    });
  } catch (error: unknown) {
    if (isInvalidKeyError(error)) {
      return jsonResponse(
        {
          error:
            'Unauthorized (401): Gemini API key tidak valid atau tidak memiliki izin. Periksa kembali key Anda di aistudio.google.com/apikey.',
        },
        401
      );
    }

    const { status, message } = sanitizeUpstreamError(error);
    return jsonResponse({ error: message }, status);
  }
};
