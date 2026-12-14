import {
  formatCount,
  formatMessage,
  SAMPLE_TRANSCRIPTS,
  STRINGS,
  type Locale,
} from './i18n';
import type { GenerationMode } from './generationMode';

export type SpeakerId = 'Speaker 1' | 'Speaker 2' | 'Speaker 3';

export const SPEAKERS: SpeakerId[] = ['Speaker 1', 'Speaker 2', 'Speaker 3'];

export type VoiceGender = 'female' | 'male';

export interface ParsedTurn {
  id: string;
  index: number;
  speaker: SpeakerId;
  text: string;
  customStyle?: string;
}

export interface SpeakerVoiceOption {
  name: string;
  tone: string;
  gender: VoiceGender;
}

/**
 * Katalog 30 prebuilt voice Gemini TTS.
 * Deskripsi karakter (tone) sesuai dokumentasi resmi ai.google.dev
 * (Speech generation — Prebuilt voices). Gender mengikuti tabel voice
 * resmi Google (dipublikasikan di docs Gemini TTS; dikuatkan silang oleh
 * beberapa mirror independen — Portkey, SkillMD, DeepWiki): 14 perempuan,
 * 16 laki-laki. Nilai `name` adalah identifier voice yang dikirim ke API
 * dan tidak boleh diubah.
 */
export const PREBUILT_VOICES: SpeakerVoiceOption[] = [
  { name: 'Zephyr', tone: 'Bright', gender: 'female' },
  { name: 'Puck', tone: 'Upbeat', gender: 'male' },
  { name: 'Charon', tone: 'Informative', gender: 'male' },
  { name: 'Kore', tone: 'Firm', gender: 'female' },
  { name: 'Fenrir', tone: 'Excitable', gender: 'male' },
  { name: 'Leda', tone: 'Youthful', gender: 'female' },
  { name: 'Orus', tone: 'Firm', gender: 'male' },
  { name: 'Aoede', tone: 'Breezy', gender: 'female' },
  { name: 'Callirrhoe', tone: 'Easy-going', gender: 'female' },
  { name: 'Autonoe', tone: 'Bright', gender: 'female' },
  { name: 'Enceladus', tone: 'Breathy', gender: 'male' },
  { name: 'Iapetus', tone: 'Clear', gender: 'male' },
  { name: 'Umbriel', tone: 'Easy-going', gender: 'male' },
  { name: 'Algieba', tone: 'Smooth', gender: 'male' },
  { name: 'Despina', tone: 'Smooth', gender: 'female' },
  { name: 'Erinome', tone: 'Clear', gender: 'female' },
  { name: 'Algenib', tone: 'Gravelly', gender: 'male' },
  { name: 'Rasalgethi', tone: 'Informative', gender: 'male' },
  { name: 'Laomedeia', tone: 'Upbeat', gender: 'female' },
  { name: 'Achernar', tone: 'Soft', gender: 'female' },
  { name: 'Alnilam', tone: 'Firm', gender: 'male' },
  { name: 'Schedar', tone: 'Even', gender: 'male' },
  { name: 'Gacrux', tone: 'Mature', gender: 'female' },
  { name: 'Pulcherrima', tone: 'Forward', gender: 'female' },
  { name: 'Achird', tone: 'Friendly', gender: 'male' },
  { name: 'Zubenelgenubi', tone: 'Casual', gender: 'male' },
  { name: 'Vindemiatrix', tone: 'Gentle', gender: 'female' },
  { name: 'Sadachbia', tone: 'Lively', gender: 'male' },
  { name: 'Sadaltager', tone: 'Knowledgeable', gender: 'male' },
  { name: 'Sulafat', tone: 'Warm', gender: 'female' },
];

export const VOCAL_TAGS: Array<{ tag: string; label: string }> = [
  { tag: '<short pause>', label: 'Short Pause' },
  { tag: '<long pause>', label: 'Long Pause' },
  { tag: '<chuckle>', label: 'Chuckle' },
  { tag: '<sigh>', label: 'Sigh' },
  { tag: '<gasp>', label: 'Gasp' },
  { tag: '<laugh>', label: 'Laugh' },
  { tag: '<breath>', label: 'Breath' },
  { tag: '|mhm|', label: 'Backchannel: mhm' },
  { tag: '|yeah|', label: 'Backchannel: yeah' },
];

export const DEFAULT_SPEAKER_1_VOICE = 'Puck';
export const DEFAULT_SPEAKER_2_VOICE = 'Leda';
export const DEFAULT_SPEAKER_3_VOICE = 'Charon';
export const DEFAULT_SPEAKER_1_STYLE = 'casual, witty young Indonesian storyteller';
export const DEFAULT_SPEAKER_2_STYLE = 'calm, deadpan elderly grandmother';
export const DEFAULT_SPEAKER_3_STYLE = 'calm, firm middle-aged father figure';

/** Satu paket konfigurasi per speaker — bentuk ini yang dikirim generik ke API. */
export interface SpeakerConfig {
  speaker: SpeakerId;
  voiceName: string;
  defaultStyle: string;
}

export const DEFAULT_SPEAKER_CONFIGS: SpeakerConfig[] = [
  { speaker: 'Speaker 1', voiceName: DEFAULT_SPEAKER_1_VOICE, defaultStyle: DEFAULT_SPEAKER_1_STYLE },
  { speaker: 'Speaker 2', voiceName: DEFAULT_SPEAKER_2_VOICE, defaultStyle: DEFAULT_SPEAKER_2_STYLE },
  { speaker: 'Speaker 3', voiceName: DEFAULT_SPEAKER_3_VOICE, defaultStyle: DEFAULT_SPEAKER_3_STYLE },
];

/** Batas panjang naskah (karakter). Generate ditolak di atas batas ini. */
export const TRANSCRIPT_MAX_CHARS = 15000;

/** Pesan error bila naskah melewati batas, atau null bila masih dalam batas. */
export function getTranscriptLimitError(
  transcript: string,
  locale: Locale = 'id'
): string | null {
  if (transcript.length <= TRANSCRIPT_MAX_CHARS) {
    return null;
  }
  return formatMessage(STRINGS[locale].errorLimitExceeded, {
    max: formatCount(TRANSCRIPT_MAX_CHARS, locale),
    count: formatCount(transcript.length, locale),
  });
}

/**
 * Hash FNV-1a 32-bit deterministik — dipakai untuk ID turn yang stabil.
 * Tanpa dependensi, cukup untuk identifikasi turn di UI (bukan keamanan).
 */
function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * ID turn yang stabil terhadap perubahan urutan: dihitung dari speaker +
 * isi teks turn, BUKAN dari nomor urut. Dua turn dengan speaker dan teks
 * yang sama persis dibedakan oleh `occurrence` (kemunculan ke-n dari pasangan
 * speaker+teks yang identik) — tanpa ini, customStyle dua turn kembar akan
 * bertabrakan. Mengubah urutan turn tidak mengubah ID-nya, jadi customStyle
 * per baris tetap nempel di turn yang benar.
 */
export function stableTurnId(
  speaker: SpeakerId,
  text: string,
  occurrence = 0
): string {
  const base = `${speaker}:${fnv1aHex(`${speaker}\n${text}`)}`;
  return occurrence > 0 ? `${base}#${occurrence + 1}` : base;
}

/**
 * Naskah contoh Bahasa Indonesia (alias lama — dipakai test dan fallback).
 * Untuk UI, pakai SAMPLE_TRANSCRIPTS[locale] dari ./i18n.
 */
export const SAMPLE_TRANSCRIPT = SAMPLE_TRANSCRIPTS.id;

export interface SpeechMetadataPayload {
  speaker: SpeakerId;
  style?: string;
}

export interface SpeechTurnPayload {
  text: string;
  speechMetadata: SpeechMetadataPayload;
}

export interface TtsGenerateRequest {
  turns: SpeechTurnPayload[];
  speakers: Array<{
    speaker: SpeakerId;
    voiceName: string;
  }>;
}

export interface BuildPayloadResult {
  payload: TtsGenerateRequest | null;
  error: string | null;
}

/**
 * Menggabungkan turn berurutan dari speaker yang sama menjadi satu turn.
 *
 * API multi-speaker Gemini menolak request yang turn-nya tidak bergantian
 * dan mengharuskan TEPAT 2 speaker terkonfigurasi — naskah seperti
 * "Speaker 1: Haloo / Speaker 1: Haloo juga" dikirim apa adanya akan
 * ditolak Google 400 ("Permintaan tidak valid"). Menggabungkan teksnya
 * dengan spasi membuat urutan turn selalu bergantian, sesuai maksud
 * pengguna (speaker yang sama melanjutkan bicara).
 *
 * Dipakai di akhir parseTranscript agar tab Parsed Turns menampilkan
 * persis apa yang dikirim ke API.
 *
 * Aturan style: style custom pertama yang tidak kosong di dalam rangkaian
 * yang digabung yang dipakai — style turn pertama menang bila keduanya
 * terisi; style turn kedua dipakai bila turn pertama tidak punya.
 * ID dihitung ulang dari teks gabungan supaya tetap stabil.
 */
export function mergeConsecutiveSameSpeakerTurns(turns: ParsedTurn[]): ParsedTurn[] {
  if (turns.length <= 1) {
    return turns.map((turn, index) => ({ ...turn, index }));
  }

  const runs: ParsedTurn[] = [];
  let current: ParsedTurn | null = null;

  for (const turn of turns) {
    if (current && current.speaker === turn.speaker) {
      // Anotasi eksplisit: tanpa ini tsc gagal inferensi sirkular (TS7022)
      // karena `current` ditugaskan ulang di loop yang sama.
      const customStyle: string = (current.customStyle ?? '').trim()
        ? (current.customStyle ?? '')
        : (turn.customStyle ?? '');
      current = {
        id: current.id,
        index: current.index,
        speaker: current.speaker,
        text: `${current.text} ${turn.text}`,
        customStyle,
      };
    } else {
      if (current) runs.push(current);
      current = { ...turn };
    }
  }
  if (current) runs.push(current);

  // ID stabil dari isi gabungan + penomoran ulang.
  const seenIdentical = new Map<string, number>();
  return runs.map((turn, index) => {
    const identicalKey = `${turn.speaker}\n${turn.text}`;
    const occurrence = seenIdentical.get(identicalKey) ?? 0;
    seenIdentical.set(identicalKey, occurrence + 1);
    return {
      ...turn,
      id: stableTurnId(turn.speaker, turn.text, occurrence),
      index,
    };
  });
}

/**
 * Strips markdown transcript headers (e.g. "## Transcript:") and parses
 * Speaker 1: / Speaker 2: / Speaker 3: segments whether separated by newlines
 * or inline within a single paragraph. Preserves inline vocal tags like
 * <short pause>, <long pause>, <chuckle>, <sigh>, <gasp>, and |mhm|.
 *
 * Turn berurutan dari speaker yang sama digabung menjadi satu turn
 * (lihat mergeConsecutiveSameSpeakerTurns) — API Gemini menolak turn
 * yang tidak bergantian.
 */
export function parseTranscript(
  rawInput: string,
  customStyles: Record<string, string> = {}
): ParsedTurn[] {
  if (!rawInput || !rawInput.trim()) {
    return [];
  }

  // Normalize line endings and remove "## Transcript:" style headers
  const cleaned = rawInput
    .replace(/\r\n?/g, '\n')
    .replace(/^\s*#{1,6}\s*transcript\s*:?\s*$/gim, '')
    .replace(/#{1,6}\s*transcript\s*:\s*/gi, '')
    .trim();

  if (!cleaned) {
    return [];
  }

  const speakerRegex = /(?:^|(?<=[\s.!?;,"')\]—–-]))(Speaker\s*([123]))\s*:/gi;
  const matches: Array<{ speaker: SpeakerId; contentStart: number; matchStart: number }> = [];

  let match: RegExpExecArray | null;
  while ((match = speakerRegex.exec(cleaned)) !== null) {
    const speakerNum = match[2];
    const speaker: SpeakerId =
      speakerNum === '1' ? 'Speaker 1' : speakerNum === '2' ? 'Speaker 2' : 'Speaker 3';
    matches.push({
      speaker,
      matchStart: match.index,
      contentStart: match.index + match[0].length,
    });
  }

  if (matches.length === 0) {
    return [];
  }

  const turns: ParsedTurn[] = [];
  // Hitung kemunculan tiap pasangan (speaker, teks) agar turn kembar
  // (teks identik dari speaker yang sama) tetap dapat ID berbeda.
  const seenIdentical = new Map<string, number>();

  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const nextMatchStart = i + 1 < matches.length ? matches[i + 1].matchStart : cleaned.length;
    const rawSegment = cleaned.slice(current.contentStart, nextMatchStart);

    // Collapse internal newlines/extra spaces into clean single spaces while preserving tags
    const spokenText = rawSegment
      .replace(/\s*\n+\s*/g, ' ')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();

    if (!spokenText) {
      continue;
    }

    const turnIndex = turns.length;
    const identicalKey = `${current.speaker}\n${spokenText}`;
    const occurrence = seenIdentical.get(identicalKey) ?? 0;
    seenIdentical.set(identicalKey, occurrence + 1);
    // ID stabil dari isi turn (bukan nomor urut): mengubah urutan turn
    // tidak memindahkan customStyle ke baris lain.
    const id = stableTurnId(current.speaker, spokenText, occurrence);
    turns.push({
      id,
      index: turnIndex,
      speaker: current.speaker,
      text: spokenText,
      customStyle: customStyles[id] ?? '',
    });
  }

  // Gabung turn berurutan speaker sama — lihat mergeConsecutiveSameSpeakerTurns.
  return mergeConsecutiveSameSpeakerTurns(turns);
}

/**
 * Builds the validated payload expected by the Gemini 3.8 TTS server route.
 * Generik terhadap jumlah speaker: `speakers` adalah daftar konfigurasi
 * (voice + style default) per speaker.
 *
 * Batas speaker mengikuti mode generate (default `efficient`, perilaku
 * lama): mode Hemat mengirim turn gabungan ke API multi-speaker Gemini
 * yang mengharuskan tepat 2 speaker, sedangkan Mode Konsisten dipecah
 * perencana menjadi request satu speaker, jadi 3 speaker sah di sini —
 * payload logisnya tetap satu, pemecahannya urusan planGeneration.
 */
export function buildTtsRequestPayload(params: {
  turns: ParsedTurn[];
  speakers: SpeakerConfig[];
  locale?: Locale;
  mode?: GenerationMode;
}): BuildPayloadResult {
  const { turns, speakers, locale = 'id', mode = 'efficient' } = params;

  if (!turns || turns.length === 0) {
    return {
      payload: null,
      error: STRINGS[locale].errorNoValidDialogue,
    };
  }

  const missingVoice = speakers.find((s) => !s.voiceName.trim());
  if (missingVoice) {
    return {
      payload: null,
      error: formatMessage(STRINGS[locale].errorMissingVoice, {
        speaker: missingVoice.speaker,
      }),
    };
  }

  // API multi-speaker Gemini mengharuskan TEPAT 2 speaker terkonfigurasi
  // (dokumen resmi: "Multi-speaker requests require exactly two speakers"),
  // jadi mode Hemat berhenti di 2. Mode Konsisten tidak pernah mengirim
  // lebih dari satu speaker per request, jadi batasnya 3 speaker naskah.
  // Tolak sejak di client dengan pesan yang jelas, jangan biarkan request
  // jalan lalu gagal 400 dengan pesan generik.
  const distinctSpeakers = new Set(turns.map((t) => t.speaker));
  const maxSpeakers = mode === 'consistent' ? 3 : 2;
  if (distinctSpeakers.size > maxSpeakers) {
    return {
      payload: null,
      error: formatMessage(
        mode === 'consistent'
          ? STRINGS[locale].errorTooManySpeakersConsistent
          : STRINGS[locale].errorTooManySpeakers,
        { count: formatCount(distinctSpeakers.size, locale) }
      ),
    };
  }

  const configBySpeaker = new Map<SpeakerId, SpeakerConfig>(
    speakers.map((s) => [s.speaker, s])
  );

  const turnPayloads: SpeechTurnPayload[] = turns.map((turn) => {
    const config = configBySpeaker.get(turn.speaker);
    const fallbackStyle = config?.defaultStyle ?? '';
    const resolvedStyle = (turn.customStyle ?? '').trim() || fallbackStyle.trim();

    const speechMetadata: SpeechMetadataPayload = {
      speaker: turn.speaker,
    };

    if (resolvedStyle) {
      speechMetadata.style = resolvedStyle;
    }

    return {
      text: turn.text,
      speechMetadata,
    };
  });

  return {
    payload: {
      turns: turnPayloads,
      speakers: speakers.map((s) => ({
        speaker: s.speaker,
        voiceName: s.voiceName.trim(),
      })),
    },
    error: null,
  };
}
