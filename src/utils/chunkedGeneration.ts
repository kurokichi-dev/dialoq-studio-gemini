/** Runner chunk berurutan yang dapat dilanjutkan dari hasil sukses. */

export class ChunkedGenerationError extends Error {
  readonly chunkIndex: number;
  readonly completed: Array<Uint8Array | null>;
  readonly originalError: unknown;

  constructor(chunkIndex: number, completed: Array<Uint8Array | null>, originalError: unknown) {
    super(originalError instanceof Error ? originalError.message : 'Chunk generation failed.');
    this.name = 'ChunkedGenerationError';
    this.chunkIndex = chunkIndex;
    this.completed = completed;
    this.originalError = originalError;
  }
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
}): Promise<Uint8Array[]> {
  const { items, request, onProgress, onChunkComplete } = params;
  const completed = items.map((_, index) => params.completed?.[index] ?? null);

  for (let index = 0; index < items.length; index++) {
    if (completed[index]) continue;
    onProgress?.(index + 1, items.length);
    try {
      completed[index] = await request(items[index], index);
    } catch (error) {
      throw new ChunkedGenerationError(index, [...completed], error);
    }
    try {
      onChunkComplete?.(index, [...completed]);
    } catch {
      // Callback penyimpanan yang gagal tidak boleh mengubah chunk yang
      // sudah sukses menjadi kegagalan generate.
    }
  }

  return completed as Uint8Array[];
}
