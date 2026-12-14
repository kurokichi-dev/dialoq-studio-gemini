import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FINISHING,
  applyFinishingToWav,
  normalizeFinishing,
  wavDurationSeconds,
  type FinishingSettings,
} from './audioFinishing';
import { encodeWav, parseWav } from './wavAudio';

const OFF: FinishingSettings = { normalize: false, trimSilence: false, fade: false };

function wav(samples: number[], sampleRate = 1000, channels = 1): Uint8Array {
  const pcm = new Uint8Array(samples.length * 2);
  const view = new DataView(pcm.buffer);
  samples.forEach((sample, i) => view.setInt16(i * 2, Math.round(sample * 32767), true));
  return encodeWav({ audioFormat: 1, channels, sampleRate, bitsPerSample: 16, pcm });
}

function samplesOf(bytes: Uint8Array): number[] {
  const parsed = parseWav(bytes);
  const view = new DataView(parsed.pcm.buffer, parsed.pcm.byteOffset, parsed.pcm.byteLength);
  return Array.from({ length: parsed.pcm.length / 2 }, (_, i) => view.getInt16(i * 2, true) / 32768);
}

function peakOf(samples: number[]): number {
  return Math.max(0, ...samples.map((sample) => Math.abs(sample)));
}

test('default finishing ketiganya hidup dan nilai asing jatuh per-field', () => {
  assert.deepEqual(DEFAULT_FINISHING, { normalize: true, trimSilence: true, fade: true });
  assert.deepEqual(normalizeFinishing({ normalize: false }), {
    normalize: false,
    trimSilence: true,
    fade: true,
  });
  assert.deepEqual(normalizeFinishing('rusak'), DEFAULT_FINISHING);
  assert.deepEqual(normalizeFinishing({ fade: 'ya' }), DEFAULT_FINISHING);
  assert.deepEqual(normalizeFinishing(null), DEFAULT_FINISHING);
});

test('semua opsi mati adalah bypass persis', () => {
  const source = wav([0, 0.5, 0, -0.5]);
  assert.equal(applyFinishingToWav(source, OFF), source);
});

test('full-silence tidak jadi kosong dan tidak diledakkan', () => {
  const output = samplesOf(applyFinishingToWav(wav(new Array(1000).fill(0)), DEFAULT_FINISHING));
  assert.equal(output.length, 1000);
  assert.equal(peakOf(output), 0);
});

test('normalisasi mengangkat peak ke sekitar -1 dBFS tanpa clipping', () => {
  const settings = { ...OFF, normalize: true };
  const lifted = samplesOf(applyFinishingToWav(wav([0.25, -0.1, 0.05]), settings));
  assert.ok(Math.abs(peakOf(lifted) - Math.pow(10, -1 / 20)) < 0.001);
  assert.ok(peakOf(lifted) < 0.9);
  // Yang sudah terlalu keras diturunkan ke target yang sama.
  const lowered = samplesOf(applyFinishingToWav(wav([1, -0.5]), settings));
  assert.ok(Math.abs(peakOf(lowered) - Math.pow(10, -1 / 20)) < 0.001);
});

test('gain normalisasi dibatasi +12 dB untuk audio sangat pelan', () => {
  const output = samplesOf(
    applyFinishingToWav(wav([0.01, -0.005]), { ...OFF, normalize: true })
  );
  // 0,01 x 10^(12/20) ≈ 0,0398 — jauh dari target, dan itu memang batasnya.
  assert.ok(peakOf(output) > 0.038 && peakOf(output) < 0.041, `peak ${peakOf(output)}`);
});

test('trim membuang hening ujung tetapi menyisakan padding sekitar 80ms', () => {
  const source = wav([
    ...new Array(500).fill(0),
    ...new Array(100).fill(0.5),
    ...new Array(500).fill(0),
  ]);
  const output = samplesOf(applyFinishingToWav(source, { ...OFF, trimSilence: true }));
  assert.equal(output.length, 80 + 100 + 80);
  assert.equal(output[79], 0);
  assert.ok(Math.abs(output[80] - 0.5) < 0.001);
  assert.ok(Math.abs(output[179] - 0.5) < 0.001);
  assert.equal(output[180], 0);
});

test('trim tidak memotong audio yang seluruhnya di bawah ambang', () => {
  const output = samplesOf(
    applyFinishingToWav(wav(new Array(300).fill(0.004)), { ...OFF, trimSilence: true })
  );
  assert.equal(output.length, 300);
});

test('trim stereo bekerja per-frame', () => {
  const frames: number[] = [];
  for (let i = 0; i < 200; i++) frames.push(0, 0);
  for (let i = 0; i < 50; i++) frames.push(0, 0.5); // hanya channel kanan bersuara
  for (let i = 0; i < 200; i++) frames.push(0, 0);
  const output = applyFinishingToWav(wav(frames, 1000, 2), { ...OFF, trimSilence: true });
  assert.equal(parseWav(output).channels, 2);
  assert.equal(samplesOf(output).length, (80 + 50 + 80) * 2);
});

test('fade menghaluskan kedua ujung tanpa menyentuh tengah', () => {
  const output = samplesOf(
    applyFinishingToWav(wav(new Array(1000).fill(0.5)), { ...OFF, fade: true })
  );
  assert.equal(output[0], 0);
  assert.equal(output[output.length - 1], 0);
  assert.ok(output[5] > 0 && output[5] < 0.5);
  assert.ok(Math.abs(output[500] - 0.5) < 0.001);
});

test('audio sangat pendek tidak ditelan fade', () => {
  const settings = { ...OFF, fade: true };
  assert.equal(samplesOf(applyFinishingToWav(wav([0.5]), settings)).length, 1);
  assert.ok(Math.abs(samplesOf(applyFinishingToWav(wav([0.5]), settings))[0] - 0.5) < 0.001);
  const two = samplesOf(applyFinishingToWav(wav([0.5, 0.5]), settings));
  assert.ok(two.every((sample) => Math.abs(sample - 0.5) < 0.001));
  const three = samplesOf(applyFinishingToWav(wav([0.5, 0.5, 0.5]), settings));
  assert.equal(three.length, 3);
  assert.ok(Math.abs(three[1] - 0.5) < 0.001);
});

test('bytes yang tidak bisa di-parse dikembalikan apa adanya dan durasinya 0', () => {
  const junk = new Uint8Array([1, 2, 3, 4]);
  assert.equal(applyFinishingToWav(junk, DEFAULT_FINISHING), junk);
  assert.equal(wavDurationSeconds(junk), 0);
});

test('durasi WAV dihitung dari frame dan sample rate', () => {
  assert.equal(wavDurationSeconds(wav(new Array(24000).fill(0), 24000)), 1);
  assert.equal(wavDurationSeconds(wav(new Array(1000).fill(0), 1000, 2)), 0.5);
});
