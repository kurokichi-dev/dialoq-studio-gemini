import { VOICE_PREVIEW_SAMPLE_TEXT, type Locale } from './i18n';
import type { SpeakerId, TtsGenerateRequest } from './transcriptParser';

/**
 * Logika murni fitur "Voice preview per speaker" — tanpa DOM, tanpa React,
 * supaya bisa diuji langsung dengan node:test.
 *
 * Alur preview memakai endpoint generate yang sudah ada: satu turn pendek
 * dari satu speaker → server otomatis memakai mode single-voice fallback
 * (speechConfig.voiceConfig), tanpa endpoint baru.
 */

/** Kalimat contoh pendek yang dibacakan preview, mengikuti locale aktif. */
export function getVoicePreviewSampleText(locale: Locale): string {
  return VOICE_PREVIEW_SAMPLE_TEXT[locale];
}

/**
 * Kunci cache audio preview. Identitas preview adalah nama voice + locale
 * (teks contoh berbeda per bahasa, jadi voice yang sama di locale berbeda
 * adalah audio yang berbeda).
 */
export function getVoicePreviewCacheKey(voiceName: string, locale: Locale): string {
  return `dialoq-voice-preview:${locale}:${voiceName.trim()}`;
}

/**
 * Payload generate untuk preview satu speaker: satu turn berisi kalimat
 * contoh, satu konfigurasi speaker. Style default speaker ikut disertakan
 * bila ada, supaya preview mewakili cara speaker itu berbunyi di generate
 * biasa — sama seperti buildTtsRequestPayload menyelesaikan style.
 */
export function buildVoicePreviewPayload(params: {
  speaker: SpeakerId;
  voiceName: string;
  locale?: Locale;
  style?: string;
}): TtsGenerateRequest {
  const { speaker, voiceName, locale = 'id', style = '' } = params;
  const text = getVoicePreviewSampleText(locale);
  const resolvedStyle = style.trim();

  return {
    turns: [
      {
        text,
        speechMetadata: {
          speaker,
          ...(resolvedStyle ? { style: resolvedStyle } : {}),
        },
      },
    ],
    speakers: [{ speaker, voiceName: voiceName.trim() }],
  };
}

export interface VoicePreviewCacheEntry {
  audioBase64: string;
  mimeType: string;
}

/**
 * Cache audio preview selama sesi — Map in-memory di level modul.
 * Sengaja bukan IndexedDB: preview hanya perlu bertahan selama sesi,
 * dan tidak ada yang boleh rusak bila storage browser tidak tersedia.
 * Satu voice = satu entri; ganti voice berarti kunci lain, jadi tidak
 * perlu invalidasi saat voice diubah.
 */
const previewCache = new Map<string, VoicePreviewCacheEntry>();

export function getCachedVoicePreview(
  key: string
): VoicePreviewCacheEntry | null {
  return previewCache.get(key) ?? null;
}

export function setCachedVoicePreview(
  key: string,
  entry: VoicePreviewCacheEntry
): void {
  previewCache.set(key, entry);
}

/** Hanya untuk test — mengosongkan cache sesi. */
export function clearVoicePreviewCache(): void {
  previewCache.clear();
}
