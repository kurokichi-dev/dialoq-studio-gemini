import test from 'node:test';
import assert from 'node:assert/strict';
import type { StoredRateLimit } from './audioStore';
import {
  AI_STUDIO_RATE_LIMIT_URL,
  buildRateLimitGuidance,
  formatCountdown,
  isRateLimitBlocking,
  rateLimitRemainingSeconds,
  toStoredRateLimit,
} from './rateLimitGuidance';

const NOW = 1_700_000_000_000;

function guidance(
  rateLimit: StoredRateLimit,
  overrides: Partial<Parameters<typeof buildRateLimitGuidance>[0]> = {}
) {
  return buildRateLimitGuidance({
    rateLimit,
    mode: 'consistent',
    completedRequests: 3,
    totalRequests: 8,
    completedTurns: 3,
    totalTurns: 7,
    now: NOW,
    locale: 'id',
    ...overrides,
  });
}

test('link batas kuota adalah halaman resmi AI Studio persis', () => {
  assert.equal(
    AI_STUDIO_RATE_LIMIT_URL,
    'https://aistudio.google.com/rate-limit?timeRange=last-28-days'
  );
});

test('keadaan 429 tersimpan hanya membawa jenis, waktu Google, dan kuota yang disebut', () => {
  assert.deepEqual(
    toStoredRateLimit({ kind: 'minute', retryAfterSeconds: 45, quotaLimit: 10 }, NOW),
    { kind: 'minute', retryAfterSeconds: 45, retryAt: NOW + 45_000, quotaLimit: 10 }
  );
  // Tanpa waktu dari Google tidak ada hitungan mundur karangan.
  assert.deepEqual(toStoredRateLimit({ kind: 'unknown' }, NOW), { kind: 'unknown' });
});

test('hitungan mundur dan penahanan tombol mengikuti waktu Google', () => {
  const minute: StoredRateLimit = { kind: 'minute', retryAt: NOW + 90_500 };
  assert.equal(rateLimitRemainingSeconds(minute, NOW), 91);
  assert.equal(isRateLimitBlocking(minute, NOW), true);
  assert.equal(isRateLimitBlocking(minute, NOW + 90_500), false);
  assert.equal(rateLimitRemainingSeconds({ kind: 'minute' }, NOW), null);
  assert.equal(isRateLimitBlocking({ kind: 'minute' }, NOW), false);
  assert.equal(isRateLimitBlocking({ kind: 'token', retryAt: NOW + 1000 }, NOW), true);
  // Kuota harian tidak mengunci tombol berjam-jam (key bisa diganti).
  assert.equal(isRateLimitBlocking({ kind: 'day', retryAt: NOW + 1000 }, NOW), false);
  // Batas tanpa rincian tidak pernah mengunci tombol.
  assert.equal(isRateLimitBlocking({ kind: 'unknown', retryAt: NOW + 1000 }, NOW), false);

  assert.equal(formatCountdown(45), '0:45');
  assert.equal(formatCountdown(725), '12:05');
  assert.equal(formatCountdown(11_045), '3:04:05');
  assert.equal(formatCountdown(90_000), '25:00:00');
  assert.equal(formatCountdown(0), '0:00');
});

test('panduan selalu menyebut request/turn yang tersimpan dan tanpa retry otomatis', () => {
  for (const kind of ['minute', 'day', 'token', 'unknown'] as const) {
    const id = guidance({ kind });
    assert.match(id.messages[0], /3 dari 8 request/);
    assert.match(id.messages[0], /3 dari 7 turn utuh/);
    assert.match(id.messages[0], /tidak mencoba lagi otomatis/);
    const en = guidance({ kind }, { locale: 'en' });
    assert.match(en.messages[0], /3 of 8 requests/);
    assert.match(en.messages[0], /will not retry automatically/);
  }
  const none = guidance({ kind: 'day' }, { completedRequests: 0, completedTurns: 0 });
  assert.match(none.messages[0], /0 dari 8 request/);
  assert.match(none.messages[0], /belum ada audio yang tersimpan/);
});

test('batas per menit: hitungan mundur menahan, tanpa waktu jujur dan tombol bebas', () => {
  const waiting = guidance({ kind: 'minute', retryAt: NOW + 45_000, quotaLimit: 10 });
  assert.equal(waiting.blocksResume, true);
  assert.match(waiting.retryMessage ?? '', /0:45/);
  assert.match(waiting.messages.join(' '), /Batas yang dilaporkan Google: 10\./);

  const passed = guidance({ kind: 'minute', retryAt: NOW - 1000 });
  assert.equal(passed.blocksResume, false);
  assert.match(passed.retryMessage ?? '', /sudah lewat/);

  const noTime = guidance({ kind: 'minute' });
  assert.equal(noTime.blocksResume, false);
  assert.equal(noTime.retryMessage, null);
  assert.match(noTime.messages.join(' '), /tidak memberi waktu tunggu pasti/);
  assert.match(noTime.messages.join(' '), /jangan tekan berulang-ulang/);
  // Nilai kuota tidak dikarang bila Google tidak menyebutnya.
  assert.doesNotMatch(noTime.messages.join(' '), /dilaporkan/);
});

test('batas token tidak menjanjikan Mode Hemat dan tidak mengklaim reset Pasifik', () => {
  const consistent = guidance({ kind: 'token', retryAt: NOW + 60_000 });
  assert.match(consistent.messages.join(' '), /persingkat naskah/);
  assert.match(consistent.messages.join(' '), /mengubah naskah akan membuang/i);
  assert.match(consistent.messages.join(' '), /tokennya mirip, jadi belum tentu lolos/);
  assert.doesNotMatch(consistent.messages.join(' '), /Pasifik/);
  assert.equal(consistent.blocksResume, true);

  const efficient = guidance({ kind: 'token' }, { mode: 'efficient' });
  assert.doesNotMatch(efficient.messages.join(' '), /belum tentu lolos/);
});

test('kuota harian menyebut reset RPD tengah malam Pasifik di kedua bahasa', () => {
  const id = guidance({ kind: 'day' });
  assert.match(id.title, /harian/);
  assert.match(id.messages.join(' '), /request per hari \(RPD\) direset tengah malam waktu Pasifik/);
  assert.match(id.messages.join(' '), /buang sisa generate/);
  const en = guidance({ kind: 'day' }, { locale: 'en' });
  assert.match(en.messages.join(' '), /requests-per-day \(RPD\) limit resets at midnight Pacific/);
});

test('batas tanpa rincian jujur, tidak menahan, dan mengarahkan ke AI Studio', () => {
  const unknown = guidance({ kind: 'unknown' });
  assert.equal(unknown.blocksResume, false);
  assert.match(unknown.messages.join(' '), /tidak memberi rincian/);
  assert.match(unknown.messages.join(' '), /AI Studio/);
  assert.doesNotMatch(unknown.messages.join(' '), /Pasifik/);
});
