import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK_MAX_SPOKEN_CHARS, chunkRunFingerprint, planChunkPayloads } from './chunkPlanner';
import {
  CONSISTENT_REQUEST_DELAY_MS,
  CONSISTENT_TURN_PAUSE_MS,
  generationPlanFingerprintMatches,
  joinGenerationAudio,
  joinPartialGenerationAudio,
  normalizeGenerationMode,
  planGeneration,
  summarizeGenerationProgress,
} from './generationMode';
import type { SpeakerId, TtsGenerateRequest } from './transcriptParser';
import { encodeWav, parseWav } from './wavAudio';

const turn = (speaker: SpeakerId, text: string, style?: string) => ({
  text,
  speechMetadata: { speaker, ...(style ? { style } : {}) },
});

function payload(turns: TtsGenerateRequest['turns']): TtsGenerateRequest {
  return {
    turns,
    speakers: [
      { speaker: 'Speaker 1', voiceName: 'Puck' },
      { speaker: 'Speaker 2', voiceName: 'Leda' },
      { speaker: 'Speaker 3', voiceName: 'Charon' },
    ],
  };
}

/** WAV mono 1.000 Hz: satu frame tepat satu milidetik. */
function wavMs(frames: number, amplitude = 0.5): Uint8Array {
  const pcm = new Uint8Array(frames * 2);
  const view = new DataView(pcm.buffer);
  for (let i = 0; i < frames; i++) view.setInt16(i * 2, Math.round(amplitude * 32767), true);
  return encodeWav({ audioFormat: 1, channels: 1, sampleRate: 1000, bitsPerSample: 16, pcm });
}

function frameCount(bytes: Uint8Array): number {
  const parsed = parseWav(bytes);
  return parsed.pcm.length / (parsed.channels * 2);
}

test('efficient adalah default dan payload-nya persis rencana chunk lama', () => {
  const input = payload([
    turn('Speaker 1', 'Halo Nek, apa kabar hari ini?', 'ceria'),
    turn('Speaker 2', 'Baik. Duduk dulu, tehnya masih panas.', 'tenang'),
    turn('Speaker 1', 'Siap, aku cerita dari awal ya.', 'ceria'),
  ]);
  const plan = planGeneration(input);
  assert.equal(plan.mode, 'efficient');
  assert.equal(plan.requestDelayMs, 0);
  assert.deepEqual(plan.payloads, planChunkPayloads(input));
  assert.equal(plan.turnCount, 3);
  assert.equal(plan.requestCount, plan.payloads.length);
  // Satu chunk memuat tiga turn: tidak ada turn tunggal yang bisa diklaim.
  assert.deepEqual(plan.requests[0].turnIndices, [0, 1, 2]);
  assert.equal(plan.requests[0].turnIndex, null);
  assert.equal(normalizeGenerationMode('aneh'), 'efficient');
  assert.equal(normalizeGenerationMode('consistent'), 'consistent');
});

test('consistent: tiga speaker, tiap request tepat satu turn dan satu speaker', () => {
  const plan = planGeneration(
    payload([
      turn('Speaker 1', 'Kita mulai.', 'ceria'),
      turn('Speaker 2', 'Silakan.', 'tenang'),
      turn('Speaker 3', 'Saya catat.', 'tegas'),
      turn('Speaker 1', 'Terima kasih.', 'ceria'),
    ]),
    'consistent'
  );
  assert.equal(plan.turnCount, 4);
  assert.equal(plan.requestCount, 4);
  assert.equal(plan.requestDelayMs, CONSISTENT_REQUEST_DELAY_MS);
  assert.deepEqual(
    plan.requests.map((request) => [
      request.turnIndex,
      request.partIndex,
      request.partCount,
      request.payload.turns.length,
      request.payload.speakers,
      request.payload.turns[0].speechMetadata.style,
    ]),
    [
      [0, 0, 1, 1, [{ speaker: 'Speaker 1', voiceName: 'Puck' }], 'ceria'],
      [1, 0, 1, 1, [{ speaker: 'Speaker 2', voiceName: 'Leda' }], 'tenang'],
      [2, 0, 1, 1, [{ speaker: 'Speaker 3', voiceName: 'Charon' }], 'tegas'],
      [3, 0, 1, 1, [{ speaker: 'Speaker 1', voiceName: 'Puck' }], 'ceria'],
    ]
  );
});

test('consistent tidak menggabung turn berbeda dari speaker yang sama', () => {
  const plan = planGeneration(
    payload([turn('Speaker 1', 'Halo.'), turn('Speaker 1', 'Masih aku.'), turn('Speaker 1', 'Lagi.')]),
    'consistent'
  );
  assert.equal(plan.requestCount, 3);
  assert.deepEqual(plan.requests.map((request) => request.turnIndex), [0, 1, 2]);
  assert.deepEqual(
    plan.payloads.map((entry) => entry.turns[0].text),
    ['Halo.', 'Masih aku.', 'Lagi.']
  );
});

test('consistent memecah turn sangat panjang di dalam turn itu saja', () => {
  const sentence = 'Ini kalimat panjang untuk menguji pemecahan turn tunggal. ';
  const longText = sentence.repeat(160).trim();
  const plan = planGeneration(
    payload([turn('Speaker 1', longText, 'narator'), turn('Speaker 2', 'Selesai?')]),
    'consistent'
  );
  const longRequests = plan.requests.filter((request) => request.turnIndex === 0);
  assert.ok(longRequests.length >= 3);
  assert.ok(
    longRequests.every(
      (request) =>
        request.payload.turns.length === 1 &&
        request.payload.turns[0].text.length <= CHUNK_MAX_SPOKEN_CHARS &&
        request.payload.turns[0].speechMetadata.style === 'narator' &&
        request.partCount === longRequests.length
    )
  );
  assert.deepEqual(
    longRequests.map((request) => request.partIndex),
    longRequests.map((_, index) => index)
  );
  assert.equal(longRequests.map((request) => request.payload.turns[0].text).join(' '), longText);
  assert.equal(plan.requests.at(-1)?.turnIndex, 1);
  assert.equal(plan.turnCount, 2);
});

test('consistent menolak turn tanpa konfigurasi voice dan melewati turn kosong', () => {
  assert.throws(
    () =>
      planGeneration(
        { turns: [turn('Speaker 3', 'Halo.')], speakers: [{ speaker: 'Speaker 1', voiceName: 'Puck' }] },
        'consistent'
      ),
    /Speaker 3/
  );
  const plan = planGeneration(
    payload([turn('Speaker 1', 'Halo.'), turn('Speaker 2', '   '), turn('Speaker 2', 'Hai.')]),
    'consistent'
  );
  assert.equal(plan.turnCount, 2);
  assert.deepEqual(plan.requests.map((request) => request.turnIndex), [0, 2]);
});

test('fingerprint membedakan mode dan voice; bentuk lama hanya untuk efficient', () => {
  // Satu turn, satu speaker: payload kedua mode identik, jadi mode dan versi
  // di fingerprint adalah satu-satunya pembeda.
  const single: TtsGenerateRequest = {
    turns: [turn('Speaker 1', 'Halo.', 'ceria')],
    speakers: [{ speaker: 'Speaker 1', voiceName: 'Puck' }],
  };
  const efficient = planGeneration(single, 'efficient');
  const consistent = planGeneration(single, 'consistent');
  assert.deepEqual(efficient.payloads, consistent.payloads);
  assert.notEqual(efficient.fingerprint, consistent.fingerprint);

  const otherVoice = planGeneration(
    { ...single, speakers: [{ speaker: 'Speaker 1', voiceName: 'Kore' }] },
    'consistent'
  );
  assert.notEqual(consistent.fingerprint, otherVoice.fingerprint);

  const legacy = chunkRunFingerprint(efficient.payloads);
  assert.ok(generationPlanFingerprintMatches(efficient, legacy));
  assert.ok(generationPlanFingerprintMatches(efficient, efficient.fingerprint));
  assert.equal(generationPlanFingerprintMatches(consistent, legacy), false);
  assert.equal(generationPlanFingerprintMatches(consistent, efficient.fingerprint), false);
});

test('progres menghitung request, turn utuh, dan awalan berurutan terpisah', () => {
  const plan = planGeneration(
    payload([
      turn('Speaker 1', 'Kalimat pertama yang cukup panjang. Kalimat kedua juga panjang.'),
      turn('Speaker 2', 'Jawaban.'),
      turn('Speaker 3', 'Penutup.'),
    ]),
    'consistent',
    40
  );
  assert.ok(plan.requests.filter((request) => request.turnIndex === 0).length >= 2);
  const completed = plan.requests.map((request) =>
    request.index === 0 || request.turnIndex === 2 ? wavMs(10) : null
  );
  const progress = summarizeGenerationProgress(plan, completed);
  assert.equal(progress.completedRequests, 2);
  assert.equal(progress.contiguousRequests, 1);
  // Turn 0 baru sebagian, turn 2 utuh meski ada lubang sebelumnya.
  assert.equal(progress.completedTurns, 1);
  assert.equal(progress.totalTurns, 3);
  assert.equal(progress.totalRequests, plan.requestCount);
});

test('penyambungan efficient langsung; consistent hanya menjeda antar-turn', () => {
  const input = payload([
    turn('Speaker 1', 'Kalimat pertama yang cukup panjang. Kalimat kedua juga panjang.'),
    turn('Speaker 2', 'Jawaban.'),
  ]);
  const consistent = planGeneration(input, 'consistent', 40);
  const parts = consistent.requests.map(() => wavMs(10));
  const turnBoundaries = consistent.requests
    .slice(1)
    .filter((request, index) => request.turnIndex !== consistent.requests[index].turnIndex).length;
  assert.equal(turnBoundaries, 1);
  // Audio keras tanpa hening tepi: satu-satunya tambahan adalah target
  // jeda antar-turn; potongan turn yang sama tidak dijeda.
  assert.equal(
    frameCount(joinGenerationAudio(consistent, parts)),
    parts.length * 10 + CONSISTENT_TURN_PAUSE_MS
  );

  const efficient = planGeneration(input, 'efficient', 40);
  const efficientParts = efficient.requests.map(() => wavMs(10));
  assert.equal(frameCount(joinGenerationAudio(efficient, efficientParts)), efficientParts.length * 10);
  assert.throws(() => joinGenerationAudio(consistent, parts.slice(1)), /tidak sama/);
});

test('audio sebagian hanya awalan berurutan, tidak melompati lubang', () => {
  const plan = planGeneration(
    payload([
      turn('Speaker 1', 'Kalimat pertama yang cukup panjang. Kalimat kedua juga panjang.'),
      turn('Speaker 2', 'Jawaban.'),
      turn('Speaker 3', 'Penutup.'),
    ]),
    'consistent',
    40
  );
  assert.equal(joinPartialGenerationAudio(plan, plan.requests.map(() => null)), null);
  assert.equal(
    joinPartialGenerationAudio(plan, plan.requests.map((r) => (r.index === 0 ? null : wavMs(10)))),
    null
  );

  // Awalan berhenti di tengah turn panjang; hasil sesudah lubang diabaikan.
  const partial = joinPartialGenerationAudio(
    plan,
    plan.requests.map((request) => (request.index === 1 ? null : wavMs(10)))
  );
  assert.ok(partial);
  assert.equal(partial.completedRequests, 1);
  assert.equal(partial.completedTurns, 0);
  assert.equal(frameCount(partial.audio), 10);

  const whole = joinPartialGenerationAudio(plan, plan.requests.map(() => wavMs(10)));
  assert.ok(whole);
  assert.equal(whole.completedRequests, plan.requestCount);
  assert.equal(whole.completedTurns, 3);
});
