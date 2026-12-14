import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToUint8Array,
  buildSpeakerVoiceConfigs,
  ensureWavBytes,
  extractRateLimitInfo,
  getRequestLimitError,
  REQUEST_MAX_BODY_BYTES,
  REQUEST_MAX_SPOKEN_CHARS,
  findUnknownVoice,
  mapUpstreamError,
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
  // Bukan klaim lama "3 speaker hanya lewat export": Mode Konsisten ada.
  assert.match(error ?? '', /Mode Konsisten/);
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

function postRequest(
  body: string,
  headers: Record<string, string> = {},
  url = 'https://dialoq-studio.pages.dev/api/generate'
): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
  });
}

const VALID_BODY = JSON.stringify({
  turns: [{ text: 'Halo', speechMetadata: { speaker: 'Speaker 1' } }],
});

test('pengaman: metode selain POST ditolak 405 dengan header Allow', async () => {
  const res = await onRequestPost(
    createContext(new Request('https://dialoq-studio.pages.dev/api/generate'))
  );
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
});

test('pengaman: content-type bukan JSON ditolak 415, JSON+charset diterima', async () => {
  const rejected = await onRequestPost(
    createContext(postRequest(VALID_BODY, { 'Content-Type': 'text/plain' }))
  );
  assert.equal(rejected.status, 415);

  // Charset sah: lolos cek content-type, berhenti di validasi turns kosong.
  const accepted = await onRequestPost(
    createContext(
      postRequest(JSON.stringify({ turns: [] }), {
        'Content-Type': 'application/json; charset=utf-8',
        'x-gemini-api-key': 'AIzaTestKey123',
      })
    )
  );
  assert.equal(accepted.status, 400);
});

test('pengaman: body melewati batas ditolak 413 sebelum di-parse', async () => {
  assert.equal(REQUEST_MAX_BODY_BYTES, 256 * 1024);
  const huge = JSON.stringify({ turns: [], padding: 'x'.repeat(REQUEST_MAX_BODY_BYTES) });
  const res = await onRequestPost(
    createContext(postRequest(huge, { 'x-gemini-api-key': 'AIzaTestKey123' }))
  );
  assert.equal(res.status, 413);
});

test('pengaman: JSON rusak dan JSON bukan objek ditolak 400', async () => {
  for (const body of ['{bukan json', '[]', '"teks"', '']) {
    const res = await onRequestPost(
      createContext(postRequest(body, { 'x-gemini-api-key': 'AIzaTestKey123' }))
    );
    assert.equal(res.status, 400, `body: ${JSON.stringify(body)}`);
  }
});

test('pengaman Origin: same-origin lolos, lintas-origin 403, tanpa Origin diizinkan', async () => {
  const emptyTurns = JSON.stringify({ turns: [] });
  const key = { 'x-gemini-api-key': 'AIzaTestKey123' };

  // Same-origin produksi/preview: berhenti di 400 turns kosong, bukan 403.
  for (const [url, origin] of [
    ['https://dialoq-studio.pages.dev/api/generate', 'https://dialoq-studio.pages.dev'],
    ['https://preview.dialoq-studio.pages.dev/api/generate', 'https://preview.dialoq-studio.pages.dev'],
    ['http://localhost:3000/api/generate', 'http://localhost:3000'],
  ] as const) {
    const res = await onRequestPost(
      createContext(postRequest(emptyTurns, { ...key, Origin: origin }, url))
    );
    assert.equal(res.status, 400, url);
  }

  // Host beda, port beda, dan Origin "null" semuanya lintas-origin.
  for (const origin of ['https://situs-lain.example', 'https://dialoq-studio.pages.dev:8443', 'null']) {
    const res = await onRequestPost(
      createContext(postRequest(emptyTurns, { ...key, Origin: origin }))
    );
    assert.equal(res.status, 403, origin);
  }

  // Tanpa Origin (curl/alat non-browser, BYOK tanpa cookie): diizinkan.
  const noOrigin = await onRequestPost(createContext(postRequest(emptyTurns, key)));
  assert.equal(noOrigin.status, 400);
});

test('API key hanya dari header: key di body saja tetap 401', async () => {
  const res = await onRequestPost(
    createContext(
      postRequest(
        JSON.stringify({
          apiKey: 'AIzaTestKey123',
          turns: [{ text: 'Halo', speechMetadata: { speaker: 'Speaker 1' } }],
        })
      )
    )
  );
  assert.equal(res.status, 401);
});

test('pesan error mengikuti x-dialoq-locale, default dan nilai asing = Indonesia', async () => {
  const id = await onRequestPost(createContext(postRequest(VALID_BODY)));
  assert.equal(id.status, 401);
  assert.match(((await id.json()) as { error: string }).error, /wajib diisi/);

  const en = await onRequestPost(
    createContext(postRequest(VALID_BODY, { 'x-dialoq-locale': 'en' }))
  );
  assert.equal(en.status, 401);
  assert.match(((await en.json()) as { error: string }).error, /API key is required/);

  const asing = await onRequestPost(
    createContext(postRequest(VALID_BODY, { 'x-dialoq-locale': 'fr' }))
  );
  assert.match(((await asing.json()) as { error: string }).error, /wajib diisi/);

  // Error validasi (voice tidak dikenal) juga dwibahasa.
  const voiceEn = await onRequestPost(
    createContext(
      postRequest(
        JSON.stringify({
          turns: [{ text: 'Halo', speechMetadata: { speaker: 'Speaker 1' } }],
          speakers: [{ speaker: 'Speaker 1', voiceName: 'NotARealVoice' }],
        }),
        { 'x-gemini-api-key': 'AIzaTestKey123', 'x-dialoq-locale': 'en' }
      )
    )
  );
  assert.equal(voiceEn.status, 400);
  assert.match(((await voiceEn.json()) as { error: string }).error, /is not recognized/);
});

test('mapUpstreamError: 429 kuota, key salah 401, timeout 504, 404 model — ID/EN tanpa bocor', () => {
  const secret = 'AIzaSyD-SECRET-KEY-LEAKED-12345';

  const quotaId = mapUpstreamError({ status: 429, message: 'Quota exceeded ' + secret });
  assert.equal(quotaId.status, 429);
  assert.match(quotaId.message, /Batas penggunaan/);
  const quotaEn = mapUpstreamError({ status: 429, message: 'Quota exceeded ' + secret }, 'en');
  assert.equal(quotaEn.status, 429);
  assert.match(quotaEn.message, /usage limit was reached/);

  for (const err of [
    { status: 403, message: 'PERMISSION_DENIED key=' + secret },
    { status: 400, message: 'API_KEY_INVALID: ' + secret },
  ]) {
    const id = mapUpstreamError(err);
    assert.equal(id.status, 401);
    assert.match(id.message, /tidak valid atau tidak memiliki izin/);
    const en = mapUpstreamError(err, 'en');
    assert.equal(en.status, 401);
    assert.match(en.message, /invalid or lacks permission/);
    assert.equal(id.message.includes(secret), false);
    assert.equal(en.message.includes(secret), false);
  }

  for (const err of [
    { status: 504, message: 'gateway' },
    { status: 408, message: 'slow' },
    { name: 'AbortError', message: 'aborted ' + secret },
    { message: 'DEADLINE_EXCEEDED ' + secret },
  ]) {
    const result = mapUpstreamError(err, 'en');
    assert.equal(result.status, 504);
    assert.match(result.message, /timeout/);
    assert.equal(result.message.includes(secret), false);
  }

  const notFound = mapUpstreamError({ status: 404, message: 'models/x not found' }, 'en');
  assert.equal(notFound.status, 404);
  assert.match(notFound.message, /model was not found/);
  assert.equal(quotaId.message.includes(secret), false);
  assert.equal(quotaEn.message.includes(secret), false);
});

/**
 * Bentuk 429 Google yang realistis: details QuotaFailure + RetryInfo.
 * Nilai project/quota di sini karangan untuk tes kebocoran.
 */
function googleQuotaBody(quotaId: string, quotaMetric: string, quotaValue: unknown, retryDelay?: string) {
  return {
    error: {
      code: 429,
      message:
        'You exceeded your current quota, please check your plan and billing details.',
      status: 'RESOURCE_EXHAUSTED',
      details: [
        {
          '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
          violations: [
            {
              quotaMetric,
              quotaId,
              quotaDimensions: { location: 'global', model: 'gemini-tts' },
              quotaValue,
            },
          ],
        },
        ...(retryDelay
          ? [
              {
                '@type': 'type.googleapis.com/google.rpc.RetryInfo',
                retryDelay,
              },
            ]
          : []),
      ],
    },
  };
}

test('429 SDK: JSON tertanam di message ApiError -> minute + RetryInfo pecahan dibulatkan ke atas', () => {
  // Bentuk asli @google/genai: ApiError hanya status + message JSON body,
  // header respons dibuang SDK.
  const sdkError = Object.assign(
    new Error(
      JSON.stringify(
        googleQuotaBody(
          'GenerateRequestsPerMinutePerProjectPerModel-FreeTier',
          'generativelanguage.googleapis.com/generate_content_free_tier_requests',
          '15',
          '12.500s'
        )
      )
    ),
    { name: 'ApiError', status: 429 }
  );

  assert.deepEqual(extractRateLimitInfo(sdkError), {
    kind: 'minute',
    retryAfterSeconds: 13,
    quotaLimit: 15,
  });

  const mapped = mapUpstreamError(sdkError, 'en');
  assert.equal(mapped.status, 429);
  assert.match(mapped.message, /usage limit was reached/);
  assert.deepEqual(mapped.rateLimit, {
    kind: 'minute',
    retryAfterSeconds: 13,
    quotaLimit: 15,
  });

  // Varian streaming SDK: awalan teks sebelum JSON yang sama.
  const streamError = {
    status: 429,
    message: `got status: RESOURCE_EXHAUSTED. ${JSON.stringify(
      googleQuotaBody(
        'GenerateRequestsPerMinutePerProjectPerModel-FreeTier',
        'generativelanguage.googleapis.com/generate_content_free_tier_requests',
        '15',
        '12s'
      )
    )}`,
  };
  assert.deepEqual(extractRateLimitInfo(streamError), {
    kind: 'minute',
    retryAfterSeconds: 12,
    quotaLimit: 15,
  });
});

test('429 REST bersarang: daily + quotaValue string, status dari error.code', () => {
  const restError = googleQuotaBody(
    'GenerateRequestsPerDayPerProjectPerModel-FreeTier',
    'generativelanguage.googleapis.com/generate_content_free_tier_requests',
    '250'
  );

  assert.deepEqual(extractRateLimitInfo(restError), {
    kind: 'day',
    quotaLimit: 250,
  });
  // Tanpa status di level atas pun harus tetap 429, bukan 500.
  const mapped = mapUpstreamError(restError);
  assert.equal(mapped.status, 429);
  assert.deepEqual(mapped.rateLimit, { kind: 'day', quotaLimit: 250 });

  // details bersarang di response.data juga terbaca.
  assert.deepEqual(
    extractRateLimitInfo({ response: { status: 429, data: restError } }),
    { kind: 'day', quotaLimit: 250 }
  );
});

test('429 token: token per menit (TPM) adalah kind token, bukan minute', () => {
  const tokenError = {
    status: 429,
    error: {
      code: 429,
      message: 'Quota exceeded.',
      status: 'RESOURCE_EXHAUSTED',
      details: [
        {
          '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
          violations: [
            {
              quotaMetric:
                'generativelanguage.googleapis.com/generate_content_free_tier_input_token_count',
              quotaId: 'GenerateContentInputTokensPerModelPerMinute-FreeTier',
              quotaValue: 1_000_000,
            },
          ],
        },
        {
          '@type': 'type.googleapis.com/google.rpc.RetryInfo',
          retryDelay: '30s',
        },
      ],
    },
  };
  assert.deepEqual(extractRateLimitInfo(tokenError), {
    kind: 'token',
    retryAfterSeconds: 30,
    quotaLimit: 1_000_000,
  });

  // Cadangan pola pesan saja: akronim TPM/RPD/RPM sebagai kata utuh.
  assert.equal(
    extractRateLimitInfo({ status: 429, message: 'TPM limit reached' }).kind,
    'token'
  );
  assert.equal(
    extractRateLimitInfo({ status: 429, message: 'RPD limit reached' }).kind,
    'day'
  );
  assert.equal(
    extractRateLimitInfo({ status: 429, message: 'too many requests per minute (RPM)' }).kind,
    'minute'
  );
});

test('429 beberapa pelanggaran: yang paling lama pulih menang, quotaLimit ikut yang terpilih', () => {
  const error = {
    status: 429,
    details: [
      {
        violations: [
          { quotaId: 'GenerateRequestsPerMinute-FreeTier', quotaValue: '15' },
          { quotaId: 'GenerateRequestsPerDay-FreeTier', quotaValue: '250' },
        ],
      },
    ],
  };
  assert.deepEqual(extractRateLimitInfo(error), { kind: 'day', quotaLimit: 250 });
});

test('429 header Retry-After: detik, HTTP-date, dan tanggal lewat = 0', () => {
  const nowMs = Date.parse('Wed, 21 Oct 2015 07:28:00 GMT');

  assert.deepEqual(
    extractRateLimitInfo(
      { status: 429, headers: new Headers({ 'Retry-After': '45' }) },
      nowMs
    ),
    { kind: 'unknown', retryAfterSeconds: 45 }
  );
  assert.deepEqual(
    extractRateLimitInfo(
      { status: 429, headers: { 'retry-after': 'Wed, 21 Oct 2015 07:29:30 GMT' } },
      nowMs
    ),
    { kind: 'unknown', retryAfterSeconds: 90 }
  );
  assert.deepEqual(
    extractRateLimitInfo(
      { status: 429, headers: { 'Retry-After': 'Wed, 21 Oct 2015 07:27:00 GMT' } },
      nowMs
    ),
    { kind: 'unknown', retryAfterSeconds: 0 }
  );
  // RetryInfo Google lebih spesifik daripada header generik.
  assert.equal(
    extractRateLimitInfo(
      {
        status: 429,
        headers: { 'Retry-After': '45' },
        details: [{ retryDelay: '12s' }],
      },
      nowMs
    ).retryAfterSeconds,
    12
  );
});

test('429 unknown dan angka tidak masuk akal dibuang, bukan di-clamp', () => {
  assert.deepEqual(extractRateLimitInfo({ status: 429, message: 'RESOURCE_EXHAUSTED' }), {
    kind: 'unknown',
  });
  assert.deepEqual(extractRateLimitInfo(null), { kind: 'unknown' });
  assert.deepEqual(extractRateLimitInfo('bukan json'), { kind: 'unknown' });

  // Retry >7 hari, quotaValue 0/negatif/teks: field-nya hilang.
  assert.deepEqual(
    extractRateLimitInfo({
      status: 429,
      details: [
        {
          violations: [
            { quotaId: 'GenerateRequestsPerDay-FreeTier', quotaValue: '0' },
          ],
        },
        { retryDelay: '999999999s' },
      ],
    }),
    { kind: 'day' }
  );
  assert.deepEqual(
    extractRateLimitInfo({
      status: 429,
      details: [
        { violations: [{ quotaId: 'KuotaAneh', quotaValue: 'banyak', limit: -5 }] },
        { retryDelay: '-12s' },
      ],
    }),
    { kind: 'unknown' }
  );
  // Objek durasi protobuf {seconds, nanos} tetap terbaca.
  assert.equal(
    extractRateLimitInfo({
      status: 429,
      details: [{ retryDelay: { seconds: '12', nanos: 500_000_000 } }],
    }).retryAfterSeconds,
    13
  );
});

test('429 jahat: project ID, key, quota ID, dan pesan mentah tidak pernah keluar', () => {
  const secret = 'AIzaSyD-SECRET-KEY-LEAKED-12345';
  const project = 'proyek-rahasia-123456';
  const error = {
    status: 429,
    message:
      `Quota exceeded for project ${project} key=${secret} ` +
      'PERMISSION_DENIED timeout. Please retry in 32.5s.',
    error: {
      code: 429,
      message: `daily quota for ${project} ${secret}`,
      status: 'RESOURCE_EXHAUSTED',
      details: [
        {
          '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
          violations: [
            {
              quotaMetric: `generativelanguage.googleapis.com/requests_${project}`,
              quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier',
              quotaDimensions: { project, apiKey: secret },
              quotaValue: '250',
            },
          ],
        },
      ],
    },
  };

  // 429 eksplisit tidak tertutup kata PERMISSION_DENIED/timeout di pesan,
  // dan angka tunggu tidak dikeruk dari teks "retry in 32.5s".
  const mapped = mapUpstreamError(error, 'en');
  assert.equal(mapped.status, 429);
  assert.deepEqual(mapped.rateLimit, { kind: 'day', quotaLimit: 250 });

  const serialized = JSON.stringify(mapped);
  for (const leaked of [
    secret,
    project,
    'GenerateRequestsPerDay',
    'generativelanguage',
    'RESOURCE_EXHAUSTED',
    'PERMISSION_DENIED',
    '32.5',
  ]) {
    assert.equal(serialized.includes(leaked), false, `bocor: ${leaked}`);
  }
});
