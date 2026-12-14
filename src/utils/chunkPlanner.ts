import type { SpeechTurnPayload, TtsGenerateRequest } from './transcriptParser';

/**
 * Perencana auto-chunking murni (tanpa DOM/React/network).
 *
 * Naskah boleh sampai 15.000 karakter, tetapi satu request dibatasi 3.500
 * karakter teks ucapan. Angka itu memberi ruang aman di bawah batas lama
 * 5.000 karakter untuk label/style/overhead JSON dan membuat timeout atau
 * kegagalan satu bagian jauh lebih murah untuk diulang.
 */
export const CHUNK_MAX_SPOKEN_CHARS = 3500;

/**
 * Satu potongan teks di dalam chunk, dengan asal turn logisnya. `turnIndex`
 * menunjuk indeks turn pada payload masukan; `partIndex`/`partCount`
 * menjelaskan posisi potongan ini bila turn itu terlalu panjang dan harus
 * dipecah. Metadata ini hanya untuk perencanaan/progres — tidak pernah
 * dikirim ke API.
 */
export interface PlannedChunkPiece {
  turn: SpeechTurnPayload;
  turnIndex: number;
  partIndex: number;
  partCount: number;
}

export interface PlannedChunk {
  turns: SpeechTurnPayload[];
  charCount: number;
  /** Sejajar persis dengan `turns` (urutan dan jumlah yang sama). */
  pieces: PlannedChunkPiece[];
}

interface ProtectedSpan {
  start: number;
  end: number;
}

const INDONESIAN_ABBREVIATIONS = new Set([
  'a.n', 'bpk', 'dkk', 'dll', 'dr', 'drs', 'dsb', 'dst', 'h', 'hj', 'ir',
  'jl', 'no', 'prof', 'rp', 'rt', 'rw', 's.d', 'sdr', 'sdri', 'u.b', 'yth',
]);

function protectedSpans(text: string): ProtectedSpan[] {
  const spans: ProtectedSpan[] = [];
  // Vocal tag <short pause> dan backchannel |mhm| adalah satu token utuh.
  for (const match of text.matchAll(/<[^<>\n]*>|\|[^|\n]*\|/g)) {
    spans.push({ start: match.index, end: match.index + match[0].length });
  }
  return spans;
}

function isInsideSpan(position: number, spans: ProtectedSpan[]): boolean {
  return spans.some((span) => position > span.start && position < span.end);
}

function isAbbreviationPeriod(text: string, periodIndex: number): boolean {
  const before = text.slice(Math.max(0, periodIndex - 16), periodIndex);
  const word = before.match(/([A-Za-z]+(?:\.[A-Za-z]+)*)$/)?.[1]?.toLowerCase();
  if (!word) return false;
  if (INDONESIAN_ABBREVIATIONS.has(word)) return true;
  // Inisial seperti "A. Rahman" bukan akhir kalimat.
  return word.length === 1;
}

function sentenceBoundaries(text: string, spans: ProtectedSpan[]): number[] {
  const boundaries: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (!'.!?…'.includes(char) || isInsideSpan(i + 1, spans)) continue;
    // Elipsis ditangani pada titik terakhir saja.
    if (char === '.' && text[i + 1] === '.') continue;
    // Desimal/ribuan seperti 3.500 atau 1.25 bukan akhir kalimat.
    if (char === '.' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '')) continue;
    if (char === '.' && isAbbreviationPeriod(text, i)) continue;

    let end = i + 1;
    while (end < text.length && /["'”’)\]]/.test(text[end])) end++;
    if (end === text.length || /\s/.test(text[end])) boundaries.push(end);
  }
  return boundaries;
}

function punctuationBoundaries(text: string, spans: ProtectedSpan[]): number[] {
  const boundaries: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (!';:,—–'.includes(text[i]) || isInsideSpan(i + 1, spans)) continue;
    let end = i + 1;
    while (end < text.length && /["'”’)\]]/.test(text[end])) end++;
    if (end === text.length || /\s/.test(text[end])) boundaries.push(end);
  }
  return boundaries;
}

function lastAtMost(values: number[], max: number): number | null {
  let result: number | null = null;
  for (const value of values) {
    if (value > max) break;
    if (value > 0) result = value;
  }
  return result;
}

function chooseCut(text: string, budget: number): number {
  const spans = protectedSpans(text);
  const minimumPreferred = Math.floor(budget * 0.45);
  const sentence = lastAtMost(sentenceBoundaries(text, spans), budget);
  if (sentence !== null && sentence >= minimumPreferred) return sentence;

  const clause = lastAtMost(punctuationBoundaries(text, spans), budget);
  if (clause !== null && clause >= minimumPreferred) return clause;
  if (sentence !== null) return sentence;
  if (clause !== null) return clause;

  // Kata terakhir yang utuh; spasi di dalam vocal tag tidak dihitung.
  for (let i = Math.min(budget, text.length - 1); i > 0; i--) {
    if (/\s/.test(text[i]) && !isInsideSpan(i, spans)) return i;
  }

  // Terpaksa: satu token tanpa spasi lebih panjang dari budget. Tetap jangan
  // membelah vocal tag/backchannel; mundur ke awal token atau lewati token
  // itu utuh bila token berada tepat di awal sisa teks.
  const containing = spans.find((span) => budget > span.start && budget < span.end);
  if (containing) return containing.start > 0 ? containing.start : containing.end;
  return budget;
}

/** Pecah satu teks panjang tanpa mengubah isi selain spasi di titik potong. */
export function splitLongText(text: string, budget = CHUNK_MAX_SPOKEN_CHARS): string[] {
  if (!Number.isInteger(budget) || budget <= 0) throw new Error('Budget chunk tidak valid.');
  const pieces: string[] = [];
  let rest = text.trim();
  while (rest.length > budget) {
    const cut = chooseCut(rest, budget);
    const piece = rest.slice(0, cut).trim();
    if (!piece) break;
    pieces.push(piece);
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}

function chunkCharCount(turns: SpeechTurnPayload[]): number {
  return turns.reduce((sum, turn) => sum + turn.text.length, 0) + Math.max(0, turns.length - 1);
}

/**
 * Kelompokkan turn berurutan sampai budget. Turn raksasa dipecah lebih dulu;
 * urutan, speaker, dan style setiap potongan dipertahankan.
 */
export function planChunks(
  turns: SpeechTurnPayload[],
  budget = CHUNK_MAX_SPOKEN_CHARS
): PlannedChunk[] {
  const pieces: PlannedChunkPiece[] = [];
  turns.forEach((turn, turnIndex) => {
    const texts = splitLongText(turn.text, budget);
    texts.forEach((text, partIndex) => {
      pieces.push({
        turn: { text, speechMetadata: { ...turn.speechMetadata } },
        turnIndex,
        partIndex,
        partCount: texts.length,
      });
    });
  });

  const toChunk = (chunkPieces: PlannedChunkPiece[]): PlannedChunk => {
    const chunkTurns = chunkPieces.map((piece) => piece.turn);
    return { turns: chunkTurns, charCount: chunkCharCount(chunkTurns), pieces: chunkPieces };
  };

  const chunks: PlannedChunk[] = [];
  let current: PlannedChunkPiece[] = [];
  for (const piece of pieces) {
    const candidate = [...current, piece];
    if (
      current.length > 0 &&
      chunkCharCount(candidate.map((entry) => entry.turn)) > budget
    ) {
      chunks.push(toChunk(current));
      current = [piece];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) chunks.push(toChunk(current));
  return chunks;
}

/** Ubah satu payload logis menjadi payload request per chunk. */
export function planChunkPayloads(
  payload: TtsGenerateRequest,
  budget = CHUNK_MAX_SPOKEN_CHARS
): TtsGenerateRequest[] {
  return planChunks(payload.turns, budget).map((chunk) => ({
    turns: chunk.turns,
    speakers: payload.speakers.map((speaker) => ({ ...speaker })),
  }));
}

/**
 * Identitas hasil audio mentah. Berisi turn/style/voice yang memengaruhi
 * hasil, tetapi sengaja tidak berisi API key atau speed (speed lokal).
 */
export function chunkRunFingerprint(payloads: TtsGenerateRequest[]): string {
  return JSON.stringify(payloads);
}
