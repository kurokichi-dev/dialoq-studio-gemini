import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVoicePreviewPayload,
  clearVoicePreviewCache,
  getCachedVoicePreview,
  getVoicePreviewCacheKey,
  getVoicePreviewSampleText,
  setCachedVoicePreview,
} from './voicePreview';

test('teks contoh preview mengikuti locale aktif', () => {
  assert.equal(getVoicePreviewSampleText('id'), 'Halo, ini contoh suara saya.');
  assert.equal(
    getVoicePreviewSampleText('en'),
    'Hello, this is a sample of my voice.'
  );
});

test('cache key memuat nama voice dan membedakan locale', () => {
  const keyId = getVoicePreviewCacheKey('Puck', 'id');
  const keyEn = getVoicePreviewCacheKey('Puck', 'en');
  const keyOther = getVoicePreviewCacheKey('Leda', 'id');

  assert.ok(keyId.includes('Puck'), `key tanpa nama voice: ${keyId}`);
  assert.notEqual(keyId, keyEn, 'locale berbeda harus beda key');
  assert.notEqual(keyId, keyOther, 'voice berbeda harus beda key');
  assert.equal(
    getVoicePreviewCacheKey('Puck', 'id'),
    keyId,
    'input sama harus key sama'
  );
});

test('cache key mengabaikan spasi di sekitar nama voice', () => {
  assert.equal(
    getVoicePreviewCacheKey('  Puck  ', 'id'),
    getVoicePreviewCacheKey('Puck', 'id')
  );
});

test('payload preview: satu turn contoh + satu konfigurasi speaker', () => {
  const payload = buildVoicePreviewPayload({
    speaker: 'Speaker 2',
    voiceName: 'Leda',
    locale: 'id',
  });

  assert.equal(payload.turns.length, 1);
  assert.equal(payload.turns[0].text, 'Halo, ini contoh suara saya.');
  assert.equal(payload.turns[0].speechMetadata.speaker, 'Speaker 2');
  assert.equal(payload.speakers.length, 1);
  assert.deepEqual(payload.speakers[0], {
    speaker: 'Speaker 2',
    voiceName: 'Leda',
  });
});

test('payload preview memakai teks Inggris saat locale en', () => {
  const payload = buildVoicePreviewPayload({
    speaker: 'Speaker 1',
    voiceName: 'Puck',
    locale: 'en',
  });

  assert.equal(payload.turns[0].text, 'Hello, this is a sample of my voice.');
});

test('payload preview menyertakan style default speaker bila ada', () => {
  const withStyle = buildVoicePreviewPayload({
    speaker: 'Speaker 1',
    voiceName: 'Puck',
    locale: 'id',
    style: 'casual, witty young Indonesian storyteller',
  });
  assert.equal(
    withStyle.turns[0].speechMetadata.style,
    'casual, witty young Indonesian storyteller'
  );

  const withoutStyle = buildVoicePreviewPayload({
    speaker: 'Speaker 1',
    voiceName: 'Puck',
    locale: 'id',
    style: '   ',
  });
  assert.equal(withoutStyle.turns[0].speechMetadata.style, undefined);
});

test('cache in-memory: simpan lalu baca per key, dan clear mengosongkan', () => {
  clearVoicePreviewCache();
  const key = getVoicePreviewCacheKey('Charon', 'en');
  assert.equal(getCachedVoicePreview(key), null);

  const entry = { audioBase64: 'aGVsbG8=', mimeType: 'audio/wav' };
  setCachedVoicePreview(key, entry);
  assert.deepEqual(getCachedVoicePreview(key), entry);

  // Key lain tidak ikut terisi.
  assert.equal(
    getCachedVoicePreview(getVoicePreviewCacheKey('Puck', 'en')),
    null
  );

  clearVoicePreviewCache();
  assert.equal(getCachedVoicePreview(key), null);
});
