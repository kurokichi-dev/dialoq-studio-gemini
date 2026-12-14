import test from 'node:test';
import assert from 'node:assert/strict';
import { applySpeedToWav, concatWavBytes, encodeWav, normalizeSpeed, parseWav } from './wavAudio';

function wav(samples: number[], sampleRate = 24000): Uint8Array {
  const pcm = new Uint8Array(samples.length * 2);
  const view = new DataView(pcm.buffer);
  samples.forEach((sample, i) => view.setInt16(i * 2, Math.round(sample * 32767), true));
  return encodeWav({ audioFormat: 1, channels: 1, sampleRate, bitsPerSample: 16, pcm });
}

function samplesOf(bytes: Uint8Array): number[] {
  const parsed = parseWav(bytes);
  const view = new DataView(parsed.pcm.buffer, parsed.pcm.byteOffset, parsed.pcm.byteLength);
  return Array.from({ length: parsed.pcm.length / 2 }, (_, i) => view.getInt16(i * 2, true) / 32768);
}

test('parser WAV membaca chunk tambahan dan padding, bukan asumsi 44 byte', () => {
  const base = wav([0.1, -0.1, 0.2]);
  const extra = new Uint8Array(8 + 3 + 1);
  extra.set([...'LIST'].map((c) => c.charCodeAt(0)), 0);
  new DataView(extra.buffer).setUint32(4, 3, true);
  extra.set([1, 2, 3], 8);
  const combined = new Uint8Array(base.length + extra.length);
  combined.set(base.subarray(0, 36), 0);
  combined.set(extra, 36);
  combined.set(base.subarray(36), 36 + extra.length);
  assert.equal(parseWav(combined).pcm.length, 6);
});

test('concat menggabungkan PCM dan menolak format berbeda', () => {
  const joined = concatWavBytes([wav([0.1, 0.2]), wav([-0.2, -0.1, 0])]);
  assert.equal(samplesOf(joined).length, 5);
  assert.throws(() => concatWavBytes([wav([0]), wav([0], 48000)]), /tidak sama/);
});

test('speed dinormalisasi dan 1,00x bypass persis', () => {
  const source = wav([0, 0.5, 0, -0.5]);
  assert.equal(applySpeedToWav(source, 1), source);
  assert.equal(normalizeSpeed(9), 1.5);
  assert.equal(normalizeSpeed(0.1), 0.75);
  assert.equal(normalizeSpeed(1.13), 1.15);
});

test('WSOLA mengubah durasi mendekati target tanpa menggeser pitch sine', () => {
  const sampleRate = 24000;
  const frequency = 200;
  const source = wav(Array.from({ length: sampleRate }, (_, i) => Math.sin(2 * Math.PI * frequency * i / sampleRate) * 0.7), sampleRate);
  for (const speed of [0.75, 1.5]) {
    const output = samplesOf(applySpeedToWav(source, speed));
    assert.ok(Math.abs(output.length - sampleRate / speed) <= 1);
    // Hitung zero-crossing naik di bagian tengah untuk menghindari tepi.
    const middle = output.slice(Math.floor(output.length * 0.2), Math.floor(output.length * 0.8));
    let crossings = 0;
    for (let i = 1; i < middle.length; i++) if (middle[i - 1] < 0 && middle[i] >= 0) crossings++;
    const estimated = crossings / (middle.length / sampleRate);
    assert.ok(Math.abs(estimated - frequency) < 12, `speed ${speed}: pitch ${estimated} Hz`);
  }
});
