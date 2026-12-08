import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64ToUint8Array,
  ensureWavBytes,
  onRequestPost,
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
