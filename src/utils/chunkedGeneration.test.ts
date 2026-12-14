import test from 'node:test';
import assert from 'node:assert/strict';
import { ChunkedGenerationError, generateChunksSequentially } from './chunkedGeneration';

test('onChunkComplete dipanggil sesudah tiap chunk sukses dengan salinan array', async () => {
  const calls: Array<{ index: number; completed: Array<Uint8Array | null> }> = [];
  const result = await generateChunksSequentially({
    items: ['a', 'b', 'c'],
    request: async (_item, index) => new Uint8Array([index + 1]),
    onChunkComplete: (index, completed) => {
      calls.push({ index, completed });
      // Mutasi salinan tidak boleh merusak hasil runner.
      completed[0] = null;
    },
  });

  assert.deepEqual(
    calls.map((call) => call.index),
    [0, 1, 2]
  );
  assert.deepEqual(calls[1].completed.slice(1), [new Uint8Array([2]), null]);
  assert.deepEqual(result, [new Uint8Array([1]), new Uint8Array([2]), new Uint8Array([3])]);
});

test('chunk yang sudah selesai tidak memicu onChunkComplete lagi', async () => {
  const indexes: number[] = [];
  const result = await generateChunksSequentially({
    items: ['a', 'b', 'c'],
    completed: [new Uint8Array([9]), null, new Uint8Array([8])],
    request: async () => new Uint8Array([2]),
    onChunkComplete: (index) => indexes.push(index),
  });
  assert.deepEqual(indexes, [1]);
  assert.deepEqual(result, [new Uint8Array([9]), new Uint8Array([2]), new Uint8Array([8])]);
});

test('kegagalan tetap ChunkedGenerationError dan callback sebelumnya sudah jalan', async () => {
  const indexes: number[] = [];
  await assert.rejects(
    generateChunksSequentially({
      items: ['a', 'b', 'c'],
      request: async (_item, index) => {
        if (index === 1) throw new Error('kuota habis');
        return new Uint8Array([index + 1]);
      },
      onChunkComplete: (index) => indexes.push(index),
    }),
    (error: unknown) => {
      assert.ok(error instanceof ChunkedGenerationError);
      assert.equal(error.chunkIndex, 1);
      assert.deepEqual(error.completed, [new Uint8Array([1]), null, null]);
      return true;
    }
  );
  assert.deepEqual(indexes, [0]);
});

test('callback yang melempar tidak menggagalkan chunk yang sudah sukses', async () => {
  const result = await generateChunksSequentially({
    items: ['a'],
    request: async () => new Uint8Array([1]),
    onChunkComplete: () => {
      throw new Error('penyimpanan ditolak');
    },
  });
  assert.deepEqual(result, [new Uint8Array([1])]);
});
