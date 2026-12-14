import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FINISHING } from './audioFinishing';
import {
  HISTORY_MAX_BYTES,
  HISTORY_MAX_ENTRIES,
  addHistoryEntry,
  deleteHistoryEntry,
  deleteResume,
  getHistoryAudio,
  listHistory,
  loadResume,
  planHistoryPrune,
  sanitizeHistoryMeta,
  sanitizeResumeRecord,
  saveResume,
  type HistoryMeta,
} from './audioStore';

function meta(id: string, createdAt: number, sizeBytes: number): HistoryMeta {
  return {
    id,
    projectId: 'project-1',
    projectName: 'Film',
    createdAt,
    durationSeconds: 10,
    speed: 1,
    finishing: { ...DEFAULT_FINISHING },
    turnCount: 4,
    sizeBytes,
  };
}

test('prune tidak membuang apa pun bila masih muat', () => {
  assert.deepEqual(planHistoryPrune([], 1024), []);
  const existing = Array.from({ length: HISTORY_MAX_ENTRIES - 1 }, (_, i) =>
    meta(`h${i}`, i, 1024)
  );
  assert.deepEqual(planHistoryPrune(existing, 1024), []);
});

test('prune membuang yang terlama sampai jumlah entri pas', () => {
  // Urutan masukan sengaja diacak: yang dibuang ditentukan createdAt.
  const existing = Array.from({ length: HISTORY_MAX_ENTRIES + 2 }, (_, i) =>
    meta(`h${i}`, 1000 + i, 1024)
  ).reverse();
  assert.deepEqual(planHistoryPrune(existing, 1024), ['h0', 'h1', 'h2']);
});

test('prune membuang yang terlama sampai total byte pas', () => {
  const chunk = 60 * 1024 * 1024;
  const existing = [meta('tua', 1, chunk), meta('tengah', 2, chunk), meta('baru', 3, chunk)];
  // 180MB + 60MB baru melewati 200MB; membuang satu terlama cukup.
  assert.deepEqual(planHistoryPrune(existing, chunk), ['tua']);
  // Entri baru sebesar batas penuh mengusir semuanya, dirinya tidak dibuang.
  assert.deepEqual(planHistoryPrune(existing, HISTORY_MAX_BYTES), ['tua', 'tengah', 'baru']);
});

test('tanpa IndexedDB semua fungsi kembali aman, tidak throw', async () => {
  assert.equal(typeof indexedDB, 'undefined');
  assert.deepEqual(await listHistory(), []);
  assert.equal(await getHistoryAudio('apa-pun'), null);
  assert.equal(
    await addHistoryEntry({
      projectId: 'project-1',
      projectName: 'Film',
      createdAt: Date.now(),
      durationSeconds: 1,
      speed: 1,
      finishing: { ...DEFAULT_FINISHING },
      turnCount: 1,
      audio: new Uint8Array([1, 2, 3]),
    }),
    null
  );
  assert.equal(
    await saveResume({
      projectId: 'project-1',
      fingerprint: 'abc',
      total: 2,
      failedIndex: 1,
      completed: [new Uint8Array([1]), null],
      updatedAt: Date.now(),
    }),
    false
  );
  assert.equal(await loadResume('project-1'), null);
  await deleteHistoryEntry('apa-pun');
  await deleteResume('project-1');
});

test('audio kosong atau tunggal melewati batas ditolak sebelum IndexedDB', async () => {
  const base = {
    projectId: 'project-1',
    projectName: 'Film',
    createdAt: Date.now(),
    durationSeconds: 1,
    speed: 1,
    finishing: { ...DEFAULT_FINISHING },
    turnCount: 1,
  };
  assert.equal(await addHistoryEntry({ ...base, audio: new Uint8Array(0) }), null);
});

test('resume lama tanpa mode adalah efficient; mode dan batas kuota selamat', () => {
  const base = {
    projectId: 'project-1',
    fingerprint: 'abc',
    total: 3,
    failedIndex: 1,
    completed: [new Uint8Array([1]), null, null],
    updatedAt: 123,
  };
  const legacy = sanitizeResumeRecord(base);
  assert.equal(legacy?.mode, 'efficient');
  assert.equal(legacy?.rateLimit, undefined);

  const consistent = sanitizeResumeRecord({
    ...base,
    mode: 'consistent',
    rateLimit: { kind: 'minute', retryAt: 1700000000000, retryAfterSeconds: 42, quotaLimit: 10 },
  });
  assert.equal(consistent?.mode, 'consistent');
  assert.deepEqual(consistent?.rateLimit, {
    kind: 'minute',
    retryAt: 1700000000000,
    retryAfterSeconds: 42,
    quotaLimit: 10,
  });

  // Nilai rusak dibuang per-field, resume-nya sendiri tidak ikut gagal.
  const damaged = sanitizeResumeRecord({
    ...base,
    mode: 'turbo',
    rateLimit: { kind: 'day', retryAt: -5, retryAfterSeconds: Number.NaN, quotaLimit: 0, apiKey: 'rahasia' },
  });
  assert.equal(damaged?.mode, 'efficient');
  assert.deepEqual(damaged?.rateLimit, { kind: 'day' });
  assert.equal(
    sanitizeResumeRecord({ ...base, rateLimit: { kind: 'entah', retryAt: 1 } })?.rateLimit,
    undefined
  );
  assert.equal(sanitizeResumeRecord({ ...base, completed: 'bukan-array' }), null);
});

test('riwayat lama tidak diklaim mode tertentu; mode sah dipertahankan', () => {
  const legacy = sanitizeHistoryMeta({ ...meta('h1', 1, 1024) });
  assert.ok(legacy);
  assert.equal('mode' in legacy, false);
  assert.equal(sanitizeHistoryMeta({ ...meta('h2', 2, 1024), mode: 'consistent' })?.mode, 'consistent');
  assert.equal(sanitizeHistoryMeta({ ...meta('h3', 3, 1024), mode: 'turbo' })?.mode, undefined);
});
