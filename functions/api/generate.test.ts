import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToUint8Array,
  buildSpeakerVoiceConfigs,
  ensureWavBytes,
  getRequestLimitError,
  REQUEST_MAX_SPOKEN_CHARS,
  findUnknownVoice,
  mergeConsecutiveSameSpeakerTurns,
  onRequestPost,
  planTtsRequest,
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

test('mergeConsecutiveSameSpeakerTurns merges runs and keeps alternation', () => {
  const merged = mergeConsecutiveSameSpeakerTurns([
    { text: 'Haloo', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
    { text: 'Haloo juga', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
    { text: 'Hai!', speechMetadata: { speaker: 'Speaker 2' } },
    { text: 'Lagi.', speechMetadata: { speaker: 'Speaker 2', style: 'calm' } },
  ]);
  assert.deepEqual(merged, [
    { text: 'Haloo Haloo juga', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
    { text: 'Hai! Lagi.', speechMetadata: { speaker: 'Speaker 2', style: 'calm' } },
  ]);
  // Style turn kedua dipakai bila turn pertama tidak punya style.
  assert.equal(
    mergeConsecutiveSameSpeakerTurns([
      { text: 'A', speechMetadata: { speaker: 'Speaker 1' } },
      { text: 'B', speechMetadata: { speaker: 'Speaker 1', style: 'whispering' } },
    ])[0].speechMetadata.style,
    'whispering'
  );
});

test('planTtsRequest uses single-voice mode for a one-speaker transcript (bug Weem)', () => {
  // Kasus pemicu bug: "Speaker 1: Haloo / Speaker 1: Haloo juga" — setelah
  // digabung tinggal 1 turn 1 speaker; mode multi akan ditolak Google 400
  // karena multiSpeakerVoiceConfig butuh TEPAT 2 speaker.
  const { plan, error } = planTtsRequest(
    [
      { text: 'Haloo', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
      { text: 'Haloo juga', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
    ],
    [{ speaker: 'Speaker 1', voiceName: 'Puck' }]
  );

  assert.equal(error, null);
  assert.ok(plan);
  assert.equal(plan.mode, 'single');
  // Cek properti SEBELUM deepEqual: assert.strict deepEqual mempersempit
  // (asserts actual is T) tipe objek yang dicek, jadi akses properti lain
  // sesudahnya akan gagal tsc.
  assert.equal(plan.parts[0].speechMetadata?.speaker, undefined);
  assert.equal(plan.speechConfig.multiSpeakerVoiceConfig, undefined);
  assert.deepEqual(plan.parts, [
    { text: 'Haloo Haloo juga', speechMetadata: { style: 'casual' } },
  ]);
  assert.deepEqual(plan.speechConfig, {
    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
  });
});

test('planTtsRequest uses multi-speaker mode for two alternating speakers', () => {
  const { plan, error } = planTtsRequest(
    [
      { text: 'Halo Nek!', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
      { text: 'Hai Cu.', speechMetadata: { speaker: 'Speaker 2', style: 'calm' } },
      { text: 'Serius nih.', speechMetadata: { speaker: 'Speaker 1', style: 'casual' } },
    ],
    [
      { speaker: 'Speaker 1', voiceName: 'Puck' },
      { speaker: 'Speaker 2', voiceName: 'Leda' },
    ]
  );

  assert.equal(error, null);
  assert.ok(plan);
  assert.equal(plan.mode, 'multi');
  assert.equal(plan.parts.length, 3);
  // Cek properti SEBELUM deepEqual (alasan sama seperti test mode single).
  assert.equal(plan.speechConfig.voiceConfig, undefined);
  assert.deepEqual(plan.speechConfig, {
    multiSpeakerVoiceConfig: {
      speakerVoiceConfigs: [
        { speaker: 'Speaker 1', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } } },
        { speaker: 'Speaker 2', voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Leda' } } },
      ],
    },
  });
});

test('planTtsRequest rejects more than 2 distinct speakers without an API call', () => {
  const { plan, error } = planTtsRequest(
    [
      { text: 'Halo!', speechMetadata: { speaker: 'Speaker 1' } },
      { text: 'Hai.', speechMetadata: { speaker: 'Speaker 2' } },
      { text: 'Ikut ya.', speechMetadata: { speaker: 'Speaker 3' } },
    ],
    [
      { speaker: 'Speaker 1', voiceName: 'Puck' },
      { speaker: 'Speaker 2', voiceName: 'Leda' },
      { speaker: 'Speaker 3', voiceName: 'Charon' },
    ]
  );

  assert.equal(plan, null);
  assert.match(error ?? '', /maksimal 2 speaker/);
  assert.match(error ?? '', /3 speaker/);
});

test('onRequestPost returns 400 for a three-speaker transcript without calling Gemini', async () => {
  const req = new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': 'AIzaTestKey123',
    },
    body: JSON.stringify({
      turns: [
        { text: 'Halo!', speechMetadata: { speaker: 'Speaker 1' } },
        { text: 'Hai.', speechMetadata: { speaker: 'Speaker 2' } },
        { text: 'Ikut ya.', speechMetadata: { speaker: 'Speaker 3' } },
      ],
      speakers: [
        { speaker: 'Speaker 1', voiceName: 'Puck' },
        { speaker: 'Speaker 2', voiceName: 'Leda' },
        { speaker: 'Speaker 3', voiceName: 'Charon' },
      ],
    }),
  });

  // Tanpa stub Gemini: bila handler sampai memanggil generateContent dengan
  // key palsu, request jaringan akan gagal — test ini hanya lolos bila
  // penolakan terjadi SEBELUM panggilan API.
  const res = await onRequestPost(createContext(req));
  assert.equal(res.status, 400);
  const data = (await res.json()) as { error: string };
  assert.match(data.error, /maksimal 2 speaker/);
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

test('batas request server menerima chunk client dan menolak request raksasa', () => {
  assert.equal(REQUEST_MAX_SPOKEN_CHARS, 4000);
  assert.equal(getRequestLimitError([{ text: 'x'.repeat(3500) }]), null);
  assert.match(getRequestLimitError([{ text: 'x'.repeat(4001) }]) ?? '', /4000/);
});
