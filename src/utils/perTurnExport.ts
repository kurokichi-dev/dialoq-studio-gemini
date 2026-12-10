import { zipSync } from 'fflate';
import { base64ToUint8Array } from './audioUtils';
import { formatMessage, STRINGS, type Locale } from './i18n';
import type {
  ParsedTurn,
  SpeakerConfig,
  TtsGenerateRequest,
} from './transcriptParser';

/**
 * Logika murni fitur "Export per turn" — tanpa DOM, tanpa React, supaya
 * bisa diuji langsung dengan node:test.
 *
 * Alurnya memakai endpoint generate yang sudah ada: tiap turn di-generate
 * secara terpisah sebagai satu turn single-speaker → server otomatis
 * memakai mode single-voice fallback. Karena tiap panggilan hanya membawa
 * 1 speaker, export per turn tetap bisa jalan untuk dialog 3 speaker
 * sekalipun generate utuh (maksimal 2 speaker) tidak bisa.
 *
 * Turn yang dipakai adalah turn HASIL MERGE dari parseTranscript — sama
 * persis dengan yang dikirim saat generate biasa.
 */

/** Nama file ZIP hasil export per turn. */
export const PER_TURN_ZIP_FILENAME = 'dialoq-export-per-turn.zip';

/**
 * Nama file audio satu turn: nomor urut 2 digit (01, 02, ...) — 3 digit
 * bila total turn mencapai 100 — diikuti ekstensi format audio.
 */
export function getPerTurnFileName(
  index: number,
  total: number,
  extension: string
): string {
  const width = total >= 100 ? 3 : 2;
  return `${String(index + 1).padStart(width, '0')}.${extension}`;
}

/** Ekstensi file dari mime type audio hasil generate. */
export function extensionFromMimeType(mimeType: string): string {
  const mime = mimeType.toLowerCase();
  if (mime.includes('mp3') || mime.includes('mpeg')) return 'mp3';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('flac')) return 'flac';
  if (mime.includes('mp4') || mime.includes('aac')) return 'm4a';
  return 'wav';
}

export interface SingleTurnPayloadResult {
  payload: TtsGenerateRequest | null;
  error: string | null;
}

/**
 * Payload generate untuk satu turn saja: satu turn + satu konfigurasi
 * speaker pemilik turn itu. Style diselesaikan dengan aturan yang sama
 * seperti buildTtsRequestPayload — style custom turn menang, bila kosong
 * pakai style default speaker.
 */
export function buildSingleTurnPayload(params: {
  turn: ParsedTurn;
  speakers: SpeakerConfig[];
  locale?: Locale;
}): SingleTurnPayloadResult {
  const { turn, speakers, locale = 'id' } = params;
  const config = speakers.find((s) => s.speaker === turn.speaker);

  if (!config || !config.voiceName.trim()) {
    return {
      payload: null,
      error: formatMessage(STRINGS[locale].errorMissingVoice, {
        speaker: turn.speaker,
      }),
    };
  }

  const resolvedStyle =
    (turn.customStyle ?? '').trim() || config.defaultStyle.trim();

  return {
    payload: {
      turns: [
        {
          text: turn.text,
          speechMetadata: {
            speaker: turn.speaker,
            ...(resolvedStyle ? { style: resolvedStyle } : {}),
          },
        },
      ],
      speakers: [
        { speaker: turn.speaker, voiceName: config.voiceName.trim() },
      ],
    },
    error: null,
  };
}

export interface PerTurnZipFile {
  fileName: string;
  audioBase64: string;
}

/**
 * Bungkus file-file audio turn menjadi satu Blob ZIP. Audio WAV tidak
 * banyak mengecil bila dikompres, jadi dipakai level 0 (stored) supaya
 * pembuatan ZIP tetap cepat untuk file besar.
 */
export function buildPerTurnZip(files: PerTurnZipFile[]): Blob {
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) {
    entries[file.fileName] = base64ToUint8Array(file.audioBase64);
  }
  const zipped = zipSync(entries, { level: 0 });
  return new Blob([zipped], { type: 'application/zip' });
}
