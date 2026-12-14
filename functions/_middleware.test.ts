import test from 'node:test';
import assert from 'node:assert/strict';
import { isProductionHostname, onRequest, PRODUCTION_HOSTNAME } from './_middleware';
import type { EventContext } from './api/generate';

function createContext(
  request: Request,
  next: () => Promise<Response>
): EventContext {
  return {
    request,
    functionPath: '/',
    waitUntil: () => {},
    passThroughOnException: () => {},
    next,
    env: {},
    params: {},
    data: {},
  };
}

function htmlResponse(): Response {
  return new Response('<!doctype html><title>Dialoq Studio</title>', {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

test('only the exact production hostname counts as production', () => {
  assert.equal(PRODUCTION_HOSTNAME, 'dialoq-studio.pages.dev');
  assert.equal(isProductionHostname('dialoq-studio.pages.dev'), true);

  for (const hostname of [
    'preview.dialoq-studio.pages.dev',
    'a1b2c3d4.dialoq-studio.pages.dev',
    'dialoq-studio.pages.dev.',
    'www.dialoq-studio.pages.dev',
    'dialoq-studio.pages.dev.evil.example',
    'localhost',
    '127.0.0.1',
  ]) {
    assert.equal(isProductionHostname(hostname), false, hostname);
  }
});

test('production responses pass through untouched, without noindex', async () => {
  const upstream = htmlResponse();
  const res = await onRequest(
    createContext(
      new Request('https://dialoq-studio.pages.dev/'),
      async () => upstream
    )
  );

  assert.equal(res, upstream);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), null);
  assert.match(await res.text(), /Dialoq Studio/);
});

test('preview alias, hash deployment, and localhost get noindex', async () => {
  for (const url of [
    'https://preview.dialoq-studio.pages.dev/',
    'https://a1b2c3d4.dialoq-studio.pages.dev/',
    'http://localhost:3000/',
    'http://127.0.0.1:8788/',
  ]) {
    const res = await onRequest(
      createContext(new Request(url), async () => htmlResponse())
    );
    assert.equal(res.headers.get('x-robots-tag'), 'noindex', url);
    assert.equal(res.status, 200, url);
    assert.match(await res.text(), /Dialoq Studio/, url);
  }
});

test('API responses keep status, body, and headers on preview', async () => {
  const res = await onRequest(
    createContext(
      new Request('https://preview.dialoq-studio.pages.dev/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turns: [] }),
      }),
      async () =>
        new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '30',
          },
        })
    )
  );

  assert.equal(res.status, 401);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  assert.equal(res.headers.get('content-type'), 'application/json');
  assert.equal(res.headers.get('retry-after'), '30');
  assert.deepEqual(await res.json(), { error: 'Unauthorized' });
});

test('static assets keep their bytes and cache headers on preview', async () => {
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const res = await onRequest(
    createContext(
      new Request('https://a1b2c3d4.dialoq-studio.pages.dev/og-image.png'),
      async () =>
        new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=0, must-revalidate',
          },
        })
    )
  );

  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(
    res.headers.get('cache-control'),
    'public, max-age=0, must-revalidate'
  );
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), bytes);
});

test('redirects and empty-body statuses survive the guard', async () => {
  const redirect = await onRequest(
    createContext(
      new Request('https://preview.dialoq-studio.pages.dev/index.html'),
      async () =>
        new Response(null, { status: 308, headers: { Location: '/' } })
    )
  );
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), '/');
  assert.equal(redirect.headers.get('x-robots-tag'), 'noindex');

  const empty = await onRequest(
    createContext(
      new Request('https://preview.dialoq-studio.pages.dev/api/generate', {
        method: 'POST',
      }),
      async () => new Response(null, { status: 204 })
    )
  );
  assert.equal(empty.status, 204);
  assert.equal(empty.headers.get('x-robots-tag'), 'noindex');
  assert.equal(await empty.text(), '');
});

test('an existing X-Robots-Tag on preview is replaced, not duplicated', async () => {
  const res = await onRequest(
    createContext(
      new Request('https://preview.dialoq-studio.pages.dev/'),
      async () =>
        new Response('ok', { headers: { 'X-Robots-Tag': 'noindex' } })
    )
  );
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
});
