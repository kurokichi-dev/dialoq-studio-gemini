/** Runner chunk berurutan yang dapat dilanjutkan dari hasil sukses. */

export class ChunkedGenerationError extends Error {
  readonly chunkIndex: number;
  readonly completed: Array<Uint8Array | null>;
  readonly originalError: unknown;

  constructor(chunkIndex: number, completed: Array<Uint8Array | null>, originalError: unknown) {
    super(
      originalError instanceof Error
        ? originalError.message
        : // DOMException (mis. AbortError) bukan instance Error di semua runtime.
          typeof originalError === 'object' &&
            originalError !== null &&
            typeof (originalError as { message?: unknown }).message === 'string' &&
            (originalError as { message: string }).message
          ? (originalError as { message: string }).message
          : 'Chunk generation failed.'
    );
    this.name = 'ChunkedGenerationError';
    this.chunkIndex = chunkIndex;
    this.completed = completed;
    this.originalError = originalError;
  }
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new Error('Generate dibatalkan.');
}

/** Tidur yang langsung bangun (menolak) bila sinyal batal dinyalakan. */
function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortReason(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function generateChunksSequentially<T>(params: {
  items: T[];
  completed?: Array<Uint8Array | null>;
  request: (item: T, index: number) => Promise<Uint8Array>;
  onProgress?: (current: number, total: number) => void;
  /**
   * Dipanggil sesudah tiap chunk yang baru sukses, dengan salinan array
   * hasil sejauh ini (mis. untuk menyimpan titik resume). Chunk yang
   * sudah selesai dari `completed` tidak memicunya lagi.
   */
  onChunkComplete?: (index: number, completed: Array<Uint8Array | null>) => void;
  /**
   * Jeda sesudah satu request baru sukses sebelum request baru berikutnya
   * dimulai (default 0 = tanpa jeda, perilaku lama). Tidak ada jeda
   * sebelum request baru pertama, untuk chunk yang sudah selesai dari
   * `completed`, sesudah request terakhir, atau sesudah kegagalan —
   * kegagalan (termasuk 429) tetap menghentikan antrean saat itu juga.
   */
  delayMs?: number;
  /**
   * Sinyal batal pemanggil. Diperiksa sebelum tiap request baru dan
   * membangunkan jeda di tengah jalan; pembatalan dilaporkan sebagai
   * ChunkedGenerationError pada indeks yang belum jalan, dengan hasil
   * yang sudah sukses tetap utuh. Membatalkan request yang sedang jalan
   * adalah urusan fungsi `request` itu sendiri.
   */
  signal?: AbortSignal;
  /** Pengganti tidur untuk test; bawaan setTimeout yang bisa dibatalkan. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<Uint8Array[]> {
  const { items, request, onProgress, onChunkComplete, signal } = params;
  const sleep = params.sleep ?? sleepWithSignal;
  const delayMs =
    typeof params.delayMs === 'number' && Number.isFinite(params.delayMs) && params.delayMs > 0
      ? params.delayMs
      : 0;
  const completed = items.map((_, index) => params.completed?.[index] ?? null);
  let generatedNew = false;

  for (let index = 0; index < items.length; index++) {
    if (completed[index]) continue;
    try {
      if (signal?.aborted) throw abortReason(signal);
      // Jeda ditaruh tepat sebelum request baru berikutnya, bukan sesudah
      // tiap sukses: dengan begitu tidak ada jeda sia-sia di ekor antrean
      // dan chunk tersimpan yang dilewati tidak menghapus jeda antar-request.
      if (generatedNew && delayMs > 0) await sleep(delayMs, signal);
      if (signal?.aborted) throw abortReason(signal);
    } catch (error) {
      throw new ChunkedGenerationError(index, [...completed], error);
    }
    onProgress?.(index + 1, items.length);
    try {
      completed[index] = await request(items[index], index);
    } catch (error) {
      throw new ChunkedGenerationError(index, [...completed], error);
    }
    generatedNew = true;
    try {
      onChunkComplete?.(index, [...completed]);
    } catch {
      // Callback penyimpanan yang gagal tidak boleh mengubah chunk yang
      // sudah sukses menjadi kegagalan generate.
    }
  }

  return completed as Uint8Array[];
}
