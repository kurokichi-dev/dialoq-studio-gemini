export type SpeakerId = 'Speaker 1' | 'Speaker 2';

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
}

export const PREBUILT_VOICES: SpeakerVoiceOption[] = [
  { name: 'Puck', tone: 'Upbeat & Conversational' },
  { name: 'Kore', tone: 'Calm & Warm' },
  { name: 'Charon', tone: 'Deep & Grounded' },
  { name: 'Aoede', tone: 'Bright & Melodic' },
  { name: 'Leda', tone: 'Gentle & Measured' },
  { name: 'Sadaltager', tone: 'Steady & Seasoned' },
  { name: 'Fenrir', tone: 'Energetic & Bold' },
  { name: 'Zephyr', tone: 'Light & Friendly' },
  { name: 'Orus', tone: 'Crisp & Direct' },
  { name: 'Sulafat', tone: 'Soft & Soothing' },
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
export const DEFAULT_SPEAKER_1_STYLE = 'casual, witty young Indonesian storyteller';
export const DEFAULT_SPEAKER_2_STYLE = 'calm, deadpan elderly grandmother';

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
 * Speaker 1: / Speaker 2: segments whether separated by newlines or inline
 * within a single paragraph. Preserves inline vocal tags like <short pause>,
 * <long pause>, <chuckle>, <sigh>, <gasp>, and |mhm|.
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

  const speakerRegex = /(?:^|(?<=[\s.!?;,"')\]—–-]))(Speaker\s*([12]))\s*:/gi;
  const matches: Array<{ speaker: SpeakerId; contentStart: number; matchStart: number }> = [];

  let match: RegExpExecArray | null;
  while ((match = speakerRegex.exec(cleaned)) !== null) {
    const speakerNum = match[2];
    const speaker: SpeakerId = speakerNum === '1' ? 'Speaker 1' : 'Speaker 2';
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
 */
export function buildTtsRequestPayload(params: {
  turns: ParsedTurn[];
  speaker1Voice: string;
  speaker2Voice: string;
  speaker1DefaultStyle: string;
  speaker2DefaultStyle: string;
}): BuildPayloadResult {
  const {
    turns,
    speaker1Voice,
    speaker2Voice,
    speaker1DefaultStyle,
    speaker2DefaultStyle,
  } = params;

  if (!turns || turns.length === 0) {
    return {
      payload: null,
      error:
        'Tidak ada dialog yang valid. Gunakan format "Speaker 1: ..." dan "Speaker 2: ..." pada transcript.',
    };
  }

  if (!speaker1Voice.trim() || !speaker2Voice.trim()) {
    return {
      payload: null,
      error: 'Pilih voice untuk Speaker 1 dan Speaker 2 terlebih dahulu.',
    };
  }

  const turnPayloads: SpeechTurnPayload[] = turns.map((turn) => {
    const fallbackStyle =
      turn.speaker === 'Speaker 1' ? speaker1DefaultStyle : speaker2DefaultStyle;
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
      speakers: [
        { speaker: 'Speaker 1', voiceName: speaker1Voice.trim() },
        { speaker: 'Speaker 2', voiceName: speaker2Voice.trim() },
      ],
    },
    error: null,
  };
}
