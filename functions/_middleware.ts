import type { PagesFunction } from './api/generate';

/**
 * Indexing guard: hanya hostname produksi persis yang boleh diindeks
 * mesin pencari. Semua hostname lain — alias preview
 * (preview.dialoq-studio.pages.dev), URL deployment ber-hash
 * (<hash>.dialoq-studio.pages.dev), custom domain yang belum resmi,
 * sampai localhost — menerima header `X-Robots-Tag: noindex`.
 *
 * Kenapa `noindex` saja, tanpa `nofollow`: noindex sudah cukup untuk
 * mengeluarkan preview dari hasil pencarian, sedangkan nofollow juga
 * akan menyuruh crawler berhenti mengikuti link di halaman preview —
 * termasuk link ke produksi dan repo — tanpa manfaat tambahan. Ini juga
 * sama dengan header bawaan Cloudflare Pages untuk preview deployment,
 * jadi middleware ini adalah lapis kedua yang eksplisit di repo (dan
 * ikut menutup respons Function, bukan hanya aset statis).
 *
 * robots.txt sengaja TIDAK memblokir crawl: kalau crawler dilarang
 * masuk, ia tidak akan pernah membaca header noindex ini.
 *
 * Middleware tidak menyentuh status, body, atau header lain — respons
 * API dan aset diteruskan apa adanya, produksi diteruskan tanpa
 * diubah sama sekali.
 *
 * CATATAN DEPLOY: sama seperti functions/api/generate.ts, kalau deploy
 * memakai `_worker.js` di luar repo (Direct Upload), file `functions/`
 * tidak dijalankan Cloudflare — logika hostname di sini WAJIB di-port
 * ke `_worker.js` itu supaya preview tetap noindex dari sisi kode.
 */

export const PRODUCTION_HOSTNAME = 'dialoq-studio.pages.dev';

/**
 * Persis hostname produksi, tanpa pengecualian: subdomain, alias
 * preview, dan bentuk trailing-dot (dialoq-studio.pages.dev.) semua
 * dianggap bukan produksi. URL parser sudah me-lowercase hostname,
 * jadi perbandingan cukup string persis.
 */
export function isProductionHostname(hostname: string): boolean {
  return hostname === PRODUCTION_HOSTNAME;
}

export const onRequest: PagesFunction = async (context) => {
  const response = await context.next();

  if (isProductionHostname(new URL(context.request.url).hostname)) {
    return response;
  }

  // 101 (Switching Protocols) tidak bisa direkonstruksi dengan
  // `new Response()` dan tidak pernah membawa konten yang bisa
  // diindeks, jadi diteruskan apa adanya.
  if (response.status === 101) {
    return response;
  }

  // Header respons dari next() bisa immutable di edge, jadi salin
  // responsnya (status, statusText, header, dan body stream ikut)
  // lalu tambahkan satu header ini saja.
  const guarded = new Response(response.body, response);
  guarded.headers.set('X-Robots-Tag', 'noindex');
  return guarded;
};
