import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENERATE_TIMEOUT_MS,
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
