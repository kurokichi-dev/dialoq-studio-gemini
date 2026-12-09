import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToUint8Array,
  buildSpeakerVoiceConfigs,
  ensureWavBytes,
  findUnknownVoice,
  onRequestPost,
  sanitizeUpstreamError,
  uint8ArrayToBase64,
  type EventContext,
} from './generate';

function createContext(request: Request): EventContext {
  return {
    request,
    functionPath: '/api/generate',
    waitUntil: () => {},
    passThroughOnException: () => {},
    next: async () => new Response('Not Found', { status: 404 }),
    env: {},
    params: {},
    data: {},
  };
}

test('returns 401 when API key is missing in header and body', async () => {
  const req = new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      turns: [{ text: 'Halo', speechMetadata: { speaker: 'Speaker 1' } }],
    }),
  });

  const res = await onRequestPost(createContext(req));
  assert.equal(res.status, 401);
  const data = (await res.json()) as { error: string };
  assert.match(data.error, /Unauthorized/i);
});

test('returns 400 when turns array is empty even with API key present', async () => {
  const req = new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': 'AIzaTestKey123',
    },
    body: JSON.stringify({ turns: [] }),
  });

  const res = await onRequestPost(createContext(req));
  assert.equal(res.status, 400);
});

test('buildSpeakerVoiceConfigs maps three speakers generically with per-speaker defaults', () => {
  const configs = buildSpeakerVoiceConfigs(
    [
      { speaker: 'Speaker 1', voiceName: 'Puck' },
      { speaker: 'Speaker 2', voiceName: 'Leda' },
      { speaker: 'Speaker 3', voiceName: 'Charon' },
    ],
    ['Speaker 1', 'Speaker 2', 'Speaker 3']
  );

  assert.deepEqual(configs, [
    { speaker: 'Speaker 1', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
    { speaker: 'Speaker 2', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Leda' } } },
    { speaker: 'Speaker 3', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
  ]);
});

test('buildSpeakerVoiceConfigs only includes speakers used in turns and falls back to defaults', () => {
  // Hanya Speaker 3 dipakai, tanpa voice yang dikirim -> default Charon
  const configs = buildSpeakerVoiceConfigs([], ['Speaker 3']);
  assert.deepEqual(configs, [
    { speaker: 'Speaker 3', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
  ]);

  // Speaker 1 dipakai dengan voice custom, Speaker 3 tidak dipakai -> tidak dikirim
  const partial = buildSpeakerVoiceConfigs(
    [{ speaker: 'Speaker 1', voiceName: 'Zephyr' }],
    ['Speaker 1']
  );
  assert.deepEqual(partial, [
    { speaker: 'Speaker 1', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
  ]);
});

test('findUnknownVoice accepts the 30 catalog voices and flags unknown ones', () => {
  assert.equal(
    findUnknownVoice([
      { speaker: 'Speaker 1', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
      { speaker: 'Speaker 2', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Leda' } } },
      { speaker: 'Speaker 3', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
    ]),
    null
  );
  assert.equal(
    findUnknownVoice([
      { speaker: 'Speaker 1', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'NotARealVoice' } } },
    ]),
    'NotARealVoice'
  );
});

test('onRequestPost returns 400 for an unknown voice without calling Gemini', async () => {
  const req = new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': 'AIzaTestKey123',
    },
    body: JSON.stringify({
      turns: [{ text: 'Halo', speechMetadata: { speaker: 'Speaker 1' } }],
      speakers: [{ speaker: 'Speaker 1', voiceName: 'NotARealVoice' }],
    }),
  });

  const res = await onRequestPost(createContext(req));
  assert.equal(res.status, 400);
  const data = (await res.json()) as { error: string };
  assert.match(data.error, /tidak dikenal/);
  assert.match(data.error, /NotARealVoice/);
});

test('sanitizeUpstreamError maps statuses to generic messages and never leaks the raw message', () => {
  const leakedSecret = 'AIzaSyD-SECRET-KEY-LEAKED-12345';
  const cases: Array<{ error: unknown; status: number; pattern: RegExp }> = [
    { error: { status: 400, message: 'INVALID_ARGUMENT: voice xyz' }, status: 400, pattern: /tidak valid/ },
    { error: { status: 404, message: 'models/gemini-3.8-flash-tts not found' }, status: 404, pattern: /tidak ditemukan/ },
    { error: { status: 429, message: 'Quota exceeded for quota metric' }, status: 429, pattern: /Batas penggunaan/ },
    { error: { status: 500, message: 'Internal error, key=' + leakedSecret }, status: 500, pattern: /bermasalah/ },
    { error: { message: 'boom: ' + leakedSecret }, status: 500, pattern: /bermasalah/ },
    { error: new Error('totally unexpected ' + leakedSecret), status: 500, pattern: /bermasalah/ },
  ];

  for (const { error, status, pattern } of cases) {
    const result = sanitizeUpstreamError(error);
    assert.equal(result.status, status);
    assert.match(result.message, pattern);
    assert.equal(result.message.includes(leakedSecret), false);
    assert.equal(result.message.includes('INVALID_ARGUMENT'), false);
  }
});

test('ensureWavBytes preserves existing RIFF WAVE header and wraps raw PCM cleanly', () => {
  const rawPcm = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
  const wrapped = ensureWavBytes(rawPcm, 'audio/l16');
  assert.equal(wrapped.mimeType, 'audio/wav');
  assert.equal(wrapped.bytes.length, 48);
  assert.equal(String.fromCharCode(...wrapped.bytes.subarray(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wrapped.bytes.subarray(8, 12)), 'WAVE');

  // Calling again must not double-wrap RIFF header
  const preserved = ensureWavBytes(wrapped.bytes, 'audio/wav');
  assert.equal(preserved.bytes.length, 48);

  // Round-trip base64 helpers
  const encoded = uint8ArrayToBase64(wrapped.bytes);
  const decoded = base64ToUint8Array(encoded);
  assert.deepEqual(decoded, wrapped.bytes);
});
