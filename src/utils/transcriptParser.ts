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

export const SAMPLE_TRANSCRIPT = `## Transcript:
Speaker 1: Nek, kemarin aku coba bikin kopi kekinian pakai gula aren dan kayu manis <short pause> eh malah rasanya kayak jamu tolak angin. <chuckle>
Speaker 2: <sigh> Sudah Nenek bilang, kopi hitam tubruk itu paling benar. Tidak usah sok jadi barista kota.
Speaker 1: Tapi Nek, di kafe harganya empat puluh lima ribu lho! Speaker 2: <gasp> Empat puluh lima ribu? <long pause> Dengan uang segitu, Nenek sudah dapat beras tiga liter di pasar, Cu.`;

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
 * Strips markdown transcript headers (e.g. "## Transcript:") and parses
 * Speaker 1: / Speaker 2: / Speaker 3: segments whether separated by newlines
 * or inline within a single paragraph. Preserves inline vocal tags like
 * <short pause>, <long pause>, <chuckle>, <sigh>, <gasp>, and |mhm|.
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
    const id = `${turnIndex}:${current.speaker}`;
    turns.push({
      id,
      index: turnIndex,
      speaker: current.speaker,
      text: spokenText,
      customStyle: customStyles[id] ?? '',
    });
  }

  return turns;
}

/**
 * Builds the validated payload expected by the Gemini 3.8 TTS server route.
 * Generik terhadap jumlah speaker: `speakers` adalah daftar konfigurasi
 * (voice + style default) per speaker — nambah speaker ke-4 nanti tinggal
 * nambah satu entri, tanpa mengubah fungsi ini.
 */
export function buildTtsRequestPayload(params: {
  turns: ParsedTurn[];
  speakers: SpeakerConfig[];
}): BuildPayloadResult {
  const { turns, speakers } = params;

  if (!turns || turns.length === 0) {
    return {
      payload: null,
      error:
        'Tidak ada dialog yang valid. Gunakan format "Speaker 1: ...", "Speaker 2: ..." atau "Speaker 3: ..." pada transcript.',
    };
  }

  const missingVoice = speakers.find((s) => !s.voiceName.trim());
  if (missingVoice) {
    return {
      payload: null,
      error: `Pilih voice untuk ${missingVoice.speaker} terlebih dahulu.`,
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
