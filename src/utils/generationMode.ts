import {
  CHUNK_MAX_SPOKEN_CHARS,
  chunkRunFingerprint,
  planChunks,
  splitLongText,
} from './chunkPlanner';
import type { TtsGenerateRequest } from './transcriptParser';
import { concatWavBytes, concatWavBytesWithBoundarySilence } from './wavAudio';

/**
 * Mode generate murni (tanpa DOM/React/network): perencanaan request,
 * identitas hasil, progres, dan penyambungan audio.
 *
 * - `efficient` (default): perilaku lama persis — turn berurutan
 *   dikelompokkan sampai budget chunk, satu request multi-speaker per
 *   chunk, audio disambung langsung.
 * - `consistent`: tiap turn logis adalah request-nya sendiri dengan tepat
 *   satu speaker terkonfigurasi, jadi tiga speaker bisa dipakai dan suara
 *   tiap turn tidak bergeser karena konteks turn lain. Turn yang sangat
 *   panjang tetap dipecah di dalam turn itu dengan budget yang sama;
 *   turn yang berbeda tidak pernah digabung, termasuk dua turn berurutan
 *   dari speaker yang sama pada payload masukan.
 *
 * Speed dan finishing tetap lokal sesudah penyambungan, jadi keduanya
 * sengaja tidak masuk rencana maupun fingerprint. API key juga tidak.
 */
export type GenerationMode = 'efficient' | 'consistent';

export const DEFAULT_GENERATION_MODE: GenerationMode = 'efficient';

/** Naikkan hanya bila arti rencana/penyambungan berubah untuk payload sama. */
export const GENERATION_PLAN_VERSION = 1;

/**
 * Jeda sesudah satu request consistent sukses sebelum request berikutnya
 * dimulai. Satu request TTS sendiri berjalan beberapa detik, jadi jarak
 * antar-awal request jauh di atas 1 detik; jeda ini meredam ledakan
 * request tanpa membuat naskah panjang terasa digantung. Ia bukan jaminan
 * lolos batas per-menit yang sangat kecil — 429 tetap menghentikan antrean
 * dan hasil yang sudah jadi disimpan untuk dilanjutkan.
 */
export const CONSISTENT_REQUEST_DELAY_MS = 1000;

/**
 * Target hening total antar-turn pada mode consistent. 280 ms kira-kira
 * jeda ganti-pembicara yang wajar: cukup terdengar sebagai ganti orang,
 * tidak sampai terasa lamban. Ini target total, bukan tambahan tetap —
 * hening yang sudah ada di tepi audio dihitung lebih dulu (lihat
 * concatWavBytesWithBoundarySilence).
 */
export const CONSISTENT_TURN_PAUSE_MS = 280;

export function isGenerationMode(value: unknown): value is GenerationMode {
  return value === 'efficient' || value === 'consistent';
}

/** Nilai asing (storage lama/rusak) jatuh ke mode default. */
export function normalizeGenerationMode(value: unknown): GenerationMode {
  return isGenerationMode(value) ? value : DEFAULT_GENERATION_MODE;
}

/** Satu potongan turn logis di dalam satu request terencana. */
export interface GenerationPlanPiece {
  /** Indeks turn pada payload masukan. */
  turnIndex: number;
  partIndex: number;
  partCount: number;
}

export interface GenerationRequestPlan {
  index: number;
  payload: TtsGenerateRequest;
  /** Semua potongan turn di request ini, sesuai urutan teksnya. */
  pieces: GenerationPlanPiece[];
  /** Indeks turn unik di request ini, sesuai urutan kemunculan. */
  turnIndices: number[];
  /**
   * Turn tunggal request ini, atau null bila request memuat lebih dari
   * satu turn (hanya bisa terjadi pada mode efficient). Pada mode
   * consistent selalu terisi.
   */
  turnIndex: number | null;
  /** Posisi potongan bila request tepat satu potongan turn, selain itu null. */
  partIndex: number | null;
  partCount: number | null;
}

export interface GenerationPlan {
  mode: GenerationMode;
  version: number;
  requests: GenerationRequestPlan[];
  /** Kemudahan drop-in: payload yang sama persis dengan requests[].payload. */
  payloads: TtsGenerateRequest[];
  /** Turn logis yang menghasilkan audio (turn kosong tidak dihitung). */
  turnCount: number;
  requestCount: number;
  /** Jeda antar-request baru untuk runner: 0 efficient, 1 detik consistent. */
  requestDelayMs: number;
  /**
   * Identitas hasil mentah: versi rencana + mode + seluruh payload request
   * (teks/style/voice). Tanpa API key, speed, atau finishing.
   */
  fingerprint: string;
}

function uniqueInOrder(values: number[]): number[] {
  return [...new Set(values)];
}

function toRequestPlan(
  index: number,
  payload: TtsGenerateRequest,
  pieces: GenerationPlanPiece[]
): GenerationRequestPlan {
  const turnIndices = uniqueInOrder(pieces.map((piece) => piece.turnIndex));
  const singlePiece = pieces.length === 1 ? pieces[0] : null;
  return {
    index,
    payload,
    pieces,
    turnIndices,
    turnIndex: turnIndices.length === 1 ? turnIndices[0] : null,
    partIndex: singlePiece ? singlePiece.partIndex : null,
    partCount: singlePiece ? singlePiece.partCount : null,
  };
}

function planEfficientRequests(
  payload: TtsGenerateRequest,
  budget: number
): GenerationRequestPlan[] {
  // Pengelompokan dan bentuk payload sama persis dengan planChunkPayloads:
  // chunk yang sama, daftar speaker utuh disalin per request.
  return planChunks(payload.turns, budget).map((chunk, index) =>
    toRequestPlan(
      index,
      {
        turns: chunk.turns,
        speakers: payload.speakers.map((speaker) => ({ ...speaker })),
      },
      chunk.pieces.map(({ turnIndex, partIndex, partCount }) => ({
        turnIndex,
        partIndex,
        partCount,
      }))
    )
  );
}

function planConsistentRequests(
  payload: TtsGenerateRequest,
  budget: number
): GenerationRequestPlan[] {
  const requests: GenerationRequestPlan[] = [];
  payload.turns.forEach((turn, turnIndex) => {
    const texts = splitLongText(turn.text, budget);
    if (texts.length === 0) return;
    const speaker = payload.speakers.find(
      (entry) => entry.speaker === turn.speechMetadata.speaker
    );
    if (!speaker) {
      throw new Error(
        `Konfigurasi voice untuk ${turn.speechMetadata.speaker} tidak ditemukan.`
      );
    }
    texts.forEach((text, partIndex) => {
      requests.push(
        toRequestPlan(
          requests.length,
          {
            turns: [{ text, speechMetadata: { ...turn.speechMetadata } }],
            // Tepat satu speaker terkonfigurasi: request single-speaker
            // sungguhan, bukan multi-speaker yang kebetulan satu turn.
            speakers: [{ ...speaker }],
          },
          [{ turnIndex, partIndex, partCount: texts.length }]
        )
      );
    });
  });
  return requests;
}

/**
 * Buat rencana request lengkap dari satu payload logis dan mode pilihan.
 * Pemanggil bertanggung jawab memvalidasi payload lebih dulu (mis. batas
 * dua speaker mode efficient); perencana ini tidak menolak tiga speaker.
 */
export function planGeneration(
  payload: TtsGenerateRequest,
  mode: GenerationMode = DEFAULT_GENERATION_MODE,
  budget = CHUNK_MAX_SPOKEN_CHARS
): GenerationPlan {
  const requests =
    mode === 'consistent'
      ? planConsistentRequests(payload, budget)
      : planEfficientRequests(payload, budget);
  const payloads = requests.map((request) => request.payload);
  return {
    mode,
    version: GENERATION_PLAN_VERSION,
    requests,
    payloads,
    turnCount: uniqueInOrder(requests.flatMap((request) => request.turnIndices)).length,
    requestCount: requests.length,
    requestDelayMs: mode === 'consistent' ? CONSISTENT_REQUEST_DELAY_MS : 0,
    fingerprint: JSON.stringify({
      version: GENERATION_PLAN_VERSION,
      mode,
      payloads,
    }),
  };
}

/**
 * Cocokkan fingerprint tersimpan dengan rencana. Selain fingerprint kanonik,
 * rencana efficient juga menerima fingerprint lama (JSON payload saja, dari
 * sebelum mode ada) supaya titik resume yang tersimpan sebelum upgrade
 * tidak hilang. Rencana consistent tidak pernah menerima bentuk lama.
 */
export function generationPlanFingerprintMatches(
  plan: GenerationPlan,
  fingerprint: string
): boolean {
  if (fingerprint === plan.fingerprint) return true;
  return plan.mode === 'efficient' && fingerprint === chunkRunFingerprint(plan.payloads);
}

export interface GenerationProgress {
  completedRequests: number;
  totalRequests: number;
  /** Turn yang seluruh potongannya sudah ada di request yang selesai. */
  completedTurns: number;
  totalTurns: number;
  /** Request selesai berurutan dari awal, tanpa lubang. */
  contiguousRequests: number;
}

type CompletedAudio = ReadonlyArray<Uint8Array | null | undefined>;

function completedTurnIndices(
  plan: GenerationPlan,
  completed: CompletedAudio
): Set<number> {
  const requestsByTurn = new Map<number, number[]>();
  for (const request of plan.requests) {
    for (const turnIndex of request.turnIndices) {
      const indexes = requestsByTurn.get(turnIndex) ?? [];
      indexes.push(request.index);
      requestsByTurn.set(turnIndex, indexes);
    }
  }
  const done = new Set<number>();
  for (const [turnIndex, indexes] of requestsByTurn) {
    if (indexes.every((index) => completed[index])) done.add(turnIndex);
  }
  return done;
}

export function summarizeGenerationProgress(
  plan: GenerationPlan,
  completed: CompletedAudio
): GenerationProgress {
  let contiguousRequests = 0;
  while (contiguousRequests < plan.requestCount && completed[contiguousRequests]) {
    contiguousRequests++;
  }
  return {
    completedRequests: plan.requests.filter((request) => completed[request.index]).length,
    totalRequests: plan.requestCount,
    completedTurns: completedTurnIndices(plan, completed).size,
    totalTurns: plan.turnCount,
    contiguousRequests,
  };
}

function joinPlannedPrefix(plan: GenerationPlan, parts: Uint8Array[]): Uint8Array {
  if (plan.mode === 'efficient' || parts.length <= 1) return concatWavBytes(parts);
  // Potongan turn yang sama disambung langsung (itu satu ucapan yang
  // dipecah karena panjang); hanya batas antar-turn yang diberi target
  // hening, dan hanya kekurangannya yang ditambah.
  const boundaryTargetMs = parts.slice(1).map((_, index) =>
    plan.requests[index].turnIndex === plan.requests[index + 1].turnIndex
      ? 0
      : CONSISTENT_TURN_PAUSE_MS
  );
  return concatWavBytesWithBoundarySilence(parts, boundaryTargetMs);
}

/** Sambung hasil lengkap; jumlah bagian harus tepat jumlah request rencana. */
export function joinGenerationAudio(plan: GenerationPlan, parts: Uint8Array[]): Uint8Array {
  if (parts.length !== plan.requestCount) {
    throw new Error(
      `Jumlah audio (${parts.length}) tidak sama dengan rencana (${plan.requestCount} request).`
    );
  }
  return joinPlannedPrefix(plan, parts);
}

export interface PartialGenerationAudio {
  audio: Uint8Array;
  /** Request berurutan dari awal yang masuk ke audio ini. */
  completedRequests: number;
  /** Turn yang sudah utuh di dalam awalan itu. */
  completedTurns: number;
}

/**
 * Audio sebagian yang aman diunduh: hanya awalan berurutan dari awal tanpa
 * lubang, tidak pernah melompati request yang belum jadi (hasil sesudah
 * lubang tidak ikut, supaya urutan dialog tidak bohong). Awalan boleh
 * berakhir di tengah turn panjang; `completedTurns` hanya menghitung turn
 * yang utuh. Null bila request pertama saja belum ada.
 */
export function joinPartialGenerationAudio(
  plan: GenerationPlan,
  completed: CompletedAudio
): PartialGenerationAudio | null {
  const { contiguousRequests } = summarizeGenerationProgress(plan, completed);
  if (contiguousRequests === 0) return null;
  const prefix = completed.slice(0, contiguousRequests) as Uint8Array[];
  const prefixCompleted: Array<Uint8Array | null> = plan.requests.map((request) =>
    request.index < contiguousRequests ? prefix[request.index] : null
  );
  return {
    audio: joinPlannedPrefix(plan, prefix),
    completedRequests: contiguousRequests,
    completedTurns: completedTurnIndices(plan, prefixCompleted).size,
  };
}
