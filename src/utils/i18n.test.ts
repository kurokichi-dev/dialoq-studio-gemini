import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectLocale,
  formatCount,
  formatMessage,
  loadStoredLocale,
  saveStoredLocale,
  SAMPLE_TRANSCRIPTS,
  STRINGS,
  type Locale,
} from './i18n';

function extractTokens(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

test('kamus id dan en punya key yang sama persis', () => {
  const idKeys = Object.keys(STRINGS.id).sort();
  const enKeys = Object.keys(STRINGS.en).sort();
  assert.deepEqual(enKeys, idKeys);
  assert.ok(idKeys.length > 40, `diharapkan >40 key, dapat ${idKeys.length}`);
});

test('tidak ada string kosong di kamus mana pun', () => {
  for (const locale of ['id', 'en'] as const) {
    for (const [key, value] of Object.entries(STRINGS[locale])) {
      assert.ok(
        value.trim().length > 0,
        `${locale}.${key} kosong`
      );
    }
  }
});

test('token {placeholder} konsisten antara id dan en', () => {
  for (const key of Object.keys(STRINGS.id) as Array<keyof typeof STRINGS.id>) {
    assert.deepEqual(
      extractTokens(STRINGS.en[key]),
      extractTokens(STRINGS.id[key]),
      `token tidak sama pada key ${key}`
    );
  }
});

test('formatMessage mengganti token dan membiarkan token tak dikenal utuh', () => {
  assert.equal(
    formatMessage('Halo {name}, {count} turns', { name: 'Nek', count: 3 }),
    'Halo Nek, 3 turns'
  );
  assert.equal(formatMessage('Halo {name}', {}), 'Halo {name}');
  assert.equal(formatMessage('tanpa token'), 'tanpa token');
});

test('formatCount mengikuti locale (id-ID vs en-US)', () => {
  assert.equal(formatCount(5001, 'id'), '5.001');
  assert.equal(formatCount(5001, 'en'), '5,001');
});

test('detectLocale: id/ms/in -> id, bahasa lain -> en', () => {
  assert.equal(detectLocale('id-ID'), 'id');
  assert.equal(detectLocale('id'), 'id');
  assert.equal(detectLocale('ms-MY'), 'id');
  assert.equal(detectLocale('in-ID'), 'id');
  assert.equal(detectLocale('en-US'), 'en');
  assert.equal(detectLocale('en-GB'), 'en');
  assert.equal(detectLocale('ja-JP'), 'en');
  assert.equal(detectLocale('vi-VN'), 'en');
  assert.equal(detectLocale(''), 'en');
  assert.equal(detectLocale(undefined), 'en');
});

test('load/save locale round-trip dengan storage injeksi', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  assert.equal(loadStoredLocale(storage), null);
  saveStoredLocale('en', storage);
  assert.equal(loadStoredLocale(storage), 'en');
  saveStoredLocale('id', storage);
  assert.equal(loadStoredLocale(storage), 'id');
  store.set('dialoq_locale_v1', 'xx');
  assert.equal(loadStoredLocale(storage), null);
});

test('sample transcript tersedia di kedua bahasa dan memakai label speaker', () => {
  // Sampel asli hanya berisi dialog Speaker 1 & 2 (Speaker 3 hanya muncul
  // di contoh placeholder) — test mengikuti isi aslinya.
  for (const locale of ['id', 'en'] as const) {
    const sample: string = SAMPLE_TRANSCRIPTS[locale as Locale];
    assert.ok(sample.includes('Speaker 1:'), `${locale} tanpa Speaker 1:`);
    assert.ok(sample.includes('Speaker 2:'), `${locale} tanpa Speaker 2:`);
    assert.ok(sample.length > 100, `${locale} terlalu pendek`);
  }
  // Versi Inggris memakai istilah khas yang sama ("tubruk").
  assert.ok(SAMPLE_TRANSCRIPTS.en.includes('tubruk'));
});

test('label mode dan batas speaker tidak lagi mengklaim gabungan selalu 2 speaker', () => {
  assert.equal(STRINGS.id.modeEfficient, 'Hemat');
  assert.equal(STRINGS.id.modeConsistent, 'Konsisten');
  assert.equal(STRINGS.en.modeEfficient, 'Efficient');
  assert.equal(STRINGS.en.modeConsistent, 'Consistent');
  // Konsisten tidak pernah dijanjikan identik: timbre boleh sedikit beda.
  assert.match(STRINGS.id.modeConsistentDesc, /Timbre masih bisa sedikit beda/);
  assert.match(STRINGS.en.modeConsistentDesc, /Timbre can still vary slightly/);
  assert.match(STRINGS.id.castHintConsistent, /3 speaker/);
  assert.match(STRINGS.en.castHintConsistent, /3 speakers/);
  assert.match(STRINGS.id.threeSpeakerHint, /Mode Konsisten/);
  assert.match(STRINGS.en.threeSpeakerHint, /Consistent mode/);
  assert.match(STRINGS.id.errorTooManySpeakers, /Mode Hemat/);
  // Reset tengah malam Pasifik hanya untuk RPD, bukan batas token.
  assert.match(STRINGS.id.rateLimitDay, /RPD/);
  assert.doesNotMatch(STRINGS.id.rateLimitToken, /Pasifik/);
  assert.doesNotMatch(STRINGS.en.rateLimitToken, /Pacific/);
});
