import test from 'node:test';
import assert from 'node:assert/strict';
import { ChunkedGenerationError, generateChunksSequentially } from './chunkedGeneration';
import { CHUNK_MAX_SPOKEN_CHARS, planChunks, splitLongText } from './chunkPlanner';
import type { SpeechTurnPayload } from './transcriptParser';

const turn = (speaker: SpeechTurnPayload['speechMetadata']['speaker'], text: string, style?: string): SpeechTurnPayload => ({
  text,
  speechMetadata: { speaker, ...(style ? { style } : {}) },
});

test('chunk planner mengelompokkan turn normal tanpa mengubah urutan/speaker/style', () => {
  const chunks = planChunks([
    turn('Speaker 1', 'Halo Nek.', 'ceria'),
    turn('Speaker 2', 'Halo juga.', 'tenang'),
    turn('Speaker 1', 'Ayo mulai.', 'ceria'),
  ], 22);
  assert.ok(chunks.every((chunk) => chunk.charCount <= 22));
  assert.deepEqual(chunks.flatMap((c) => c.turns.map((t) => [t.speechMetadata.speaker, t.text, t.speechMetadata.style])), [
    ['Speaker 1', 'Halo Nek.', 'ceria'],
    ['Speaker 2', 'Halo juga.', 'tenang'],
    ['Speaker 1', 'Ayo mulai.', 'ceria'],
  ]);
});

test('turn raksasa dipecah di kalimat dan vocal tag tidak dibelah', () => {
  const text = Array.from({ length: 30 }, (_, i) => `Kalimat nomor ${i + 1} <short pause> tetap utuh dan jelas.`).join(' ');
  const pieces = splitLongText(text, 120);
  assert.ok(pieces.length > 5);
  assert.ok(pieces.every((piece) => piece.length <= 120));
  assert.ok(pieces.every((piece) => !/<[^>]*$/.test(piece) && !/^[^<]*>/.test(piece)));
  assert.equal(pieces.join(' '), text);
});

test('singkatan Indonesia tidak dianggap akhir kalimat', () => {
  assert.equal(splitLongText('Bpk. Rahman datang membawa kopi.', 12)[0], 'Bpk. Rahman');
});

test('naskah 15.000 karakter menjadi chunk aman di bawah budget request', () => {
  const sentence = 'Ini kalimat dialog yang cukup panjang untuk menguji auto-chunking. ';
  const text = sentence.repeat(Math.ceil(15000 / sentence.length)).slice(0, 15000).trim();
  const chunks = planChunks([turn('Speaker 1', text, 'narator')]);
  assert.ok(chunks.length >= 5);
  assert.ok(chunks.every((chunk) => chunk.charCount <= CHUNK_MAX_SPOKEN_CHARS));
  assert.ok(chunks.every((chunk) => chunk.turns.every((t) => t.speechMetadata.style === 'narator')));
});

test('runner berurutan menyimpan sukses dan retry hanya sisa', async () => {
  const calls: number[] = [];
  let failSecond = true;
  const request = async (_item: string, index: number) => {
    calls.push(index);
    if (index === 1 && failSecond) throw new Error('sementara gagal');
    return new Uint8Array([index + 1]);
  };
  let failure: ChunkedGenerationError | null = null;
  try {
    await generateChunksSequentially({ items: ['a', 'b', 'c'], request });
  } catch (error) {
    failure = error as ChunkedGenerationError;
  }
  assert.ok(failure);
  assert.equal(failure.chunkIndex, 1);
  assert.deepEqual(calls, [0, 1]);
  failSecond = false;
  const results = await generateChunksSequentially({ items: ['a', 'b', 'c'], completed: failure.completed, request });
  assert.deepEqual(calls, [0, 1, 1, 2]);
  assert.deepEqual(results.map((r) => r[0]), [1, 2, 3]);
});
