import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENERATE_TIMEOUT_MS,
  GenerateAudioError,
  requestGenerateAudio,
} from './generateAudio';
import type { TtsGenerateRequest } from './transcriptParser';

const PAYLOAD: TtsGenerateRequest = {
  turns: [{ text: 'Halo Nek!', speechMetadata: { speaker: 'Speaker 1' } }],
  speakers: [{ speaker: 'Speaker 1', voiceName: 'Puck' }],
};

function audioResponseBody() {
  return {
    audioBase64: Buffer.from([0x01, 0x02, 0x03, 0x04]).toString('base64'),
    mimeType: 'audio/wav',
    turnCount: 1,
  };
}

test('timeout generate adalah 120 detik', () => {
  assert.equal(GENERATE_TIMEOUT_MS, 120_000);
});

test('requestGenerateAudio rejects with AbortError when the signal is aborted mid-flight', async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  try {
    // fetch yang tidak pernah selesai sendiri — hanya abort yang menghentikannya
    globalThis.fetch = (() =>
      new Promise((_resolve, reject) => {
        controller.signal.addEventListener('abort', () => {
          const err = new DOMException('The operation was aborted.', 'AbortError');
          reject(err);
        });
      })) as typeof fetch;

    const promise = requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', controller.signal);
    controller.abort();
    await assert.rejects(promise, (err: unknown) => {
      assert.ok(err instanceof DOMException);
      assert.equal((err as DOMException).name, 'AbortError');
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('requestGenerateAudio throws the server error message on non-OK response', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Voice "X" tidak dikenal.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', new AbortController().signal),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.equal(err.message, 'Voice "X" tidak dikenal.');
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('requestGenerateAudio returns audio result on success', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(audioResponseBody()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const result = await requestGenerateAudio(
      PAYLOAD,
      'AIzaTestKey123',
      new AbortController().signal
    );
    assert.equal(result.mimeType, 'audio/wav');
    assert.equal(result.turnCount, 1);
    assert.ok(result.audioBase64.length > 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('requestGenerateAudio mengirim header x-dialoq-locale sesuai bahasa UI', async () => {
  const originalFetch = globalThis.fetch;
  const seen: Array<Record<string, string>> = [];
  try {
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      seen.push({ ...(init?.headers as Record<string, string>) });
      return new Response(JSON.stringify(audioResponseBody()), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    await requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', new AbortController().signal, 'en');
    await requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', new AbortController().signal);

    assert.equal(seen[0]['x-dialoq-locale'], 'en');
    assert.equal(seen[1]['x-dialoq-locale'], 'id');
    assert.equal(seen[0]['x-gemini-api-key'], 'AIzaTestKey123');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

async function withFetchResponse(
  response: () => Response,
  run: () => Promise<void>
): Promise<void> {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => response()) as typeof fetch;
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function rejectedGenerateError(): Promise<GenerateAudioError> {
  try {
    await requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', new AbortController().signal);
  } catch (err) {
    assert.ok(err instanceof GenerateAudioError, `bukan GenerateAudioError: ${String(err)}`);
    return err;
  }
  assert.fail('requestGenerateAudio seharusnya melempar');
}

test('429 dengan metadata: GenerateAudioError membawa status + rateLimit tersanitasi', async () => {
  await withFetchResponse(
    () =>
      jsonResponse(
        {
          error: 'Batas penggunaan API Gemini tercapai. Tunggu sebentar lalu coba lagi.',
          rateLimit: {
            kind: 'minute',
            retryAfterSeconds: 12.5,
            quotaLimit: 15,
            // Field mentah tambahan tidak boleh ikut terbawa.
            quotaId: 'GenerateRequestsPerMinute-FreeTier',
            project: 'proyek-rahasia-123456',
          },
        },
        429
      ),
    async () => {
      const err = await rejectedGenerateError();
      assert.equal(err.name, 'GenerateAudioError');
      assert.equal(err.status, 429);
      assert.match(err.message, /Batas penggunaan/);
      assert.deepEqual(err.rateLimit, {
        kind: 'minute',
        retryAfterSeconds: 13,
        quotaLimit: 15,
      });
    }
  );
});

test('429 tanpa metadata / metadata rusak: rateLimit unknown, angka tidak masuk akal dibuang', async () => {
  for (const body of [
    { error: 'Batas tercapai.' },
    { error: 'Batas tercapai.', rateLimit: null },
    { error: 'Batas tercapai.', rateLimit: 'minute' },
    { error: 'Batas tercapai.', rateLimit: { kind: 'sejam', retryAfterSeconds: '12', quotaLimit: -1 } },
    { error: 'Batas tercapai.', rateLimit: { kind: 'day', retryAfterSeconds: 999_999_999, quotaLimit: 0 } },
  ]) {
    await withFetchResponse(
      () => jsonResponse(body, 429),
      async () => {
        const err = await rejectedGenerateError();
        assert.equal(err.status, 429);
        // kind day yang valid tetap dipertahankan; sisanya unknown polos.
        assert.deepEqual(
          err.rateLimit,
          (body as { rateLimit?: { kind?: string } }).rateLimit?.kind === 'day'
            ? { kind: 'day' }
            : { kind: 'unknown' }
        );
      }
    );
  }

  // Body bukan JSON sama sekali pada 429 tetap unknown + pesan cadangan.
  await withFetchResponse(
    () => new Response('Too Many Requests', { status: 429 }),
    async () => {
      const err = await rejectedGenerateError();
      assert.equal(err.status, 429);
      assert.deepEqual(err.rateLimit, { kind: 'unknown' });
      assert.match(err.message, /429/);
    }
  );
});

test('non-429: GenerateAudioError berstatus tanpa rateLimit, walau body membawanya', async () => {
  await withFetchResponse(
    () =>
      jsonResponse(
        { error: 'Voice "X" tidak dikenal.', rateLimit: { kind: 'day', quotaLimit: 250 } },
        400
      ),
    async () => {
      const err = await rejectedGenerateError();
      assert.equal(err.status, 400);
      assert.equal(err.rateLimit, undefined);
      assert.equal(err.message, 'Voice "X" tidak dikenal.');
    }
  );

  // 200 tanpa audio adalah error body, bukan sukses diam-diam.
  await withFetchResponse(
    () => jsonResponse({ error: 'Model tidak mengembalikan data audio.' }, 200),
    async () => {
      const err = await rejectedGenerateError();
      assert.equal(err.status, 200);
      assert.equal(err.rateLimit, undefined);
    }
  );
});

test('AbortError diteruskan apa adanya, termasuk abort di tengah pembacaan body', async () => {
  const originalFetch = globalThis.fetch;
  try {
    const aborted = new DOMException('The operation was aborted.', 'AbortError');
    globalThis.fetch = (async () => {
      throw aborted;
    }) as typeof fetch;
    await assert.rejects(
      requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', new AbortController().signal),
      (err: unknown) => err === aborted
    );

    // fetch selesai, lalu body-nya yang ter-abort.
    globalThis.fetch = (async () =>
      ({
        ok: false,
        status: 429,
        json: async () => {
          throw aborted;
        },
      }) as unknown as Response) as typeof fetch;
    await assert.rejects(
      requestGenerateAudio(PAYLOAD, 'AIzaTestKey123', new AbortController().signal),
      (err: unknown) => err === aborted
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
