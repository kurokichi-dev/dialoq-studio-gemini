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

test('jeda hanya di antara request baru, bukan di awal/ekor/dari resume', async () => {
  const events: string[] = [];
  const result = await generateChunksSequentially({
    items: ['a', 'b', 'c', 'd'],
    completed: [new Uint8Array([9]), null, new Uint8Array([8]), null],
    delayMs: 1000,
    sleep: async (ms) => {
      events.push(`tidur:${ms}`);
    },
    request: async (_item, index) => {
      events.push(`request:${index}`);
      return new Uint8Array([index + 1]);
    },
  });
  // Chunk tersimpan yang dilewati tidak menghapus jeda antar-request baru.
  assert.deepEqual(events, ['request:1', 'tidur:1000', 'request:3']);
  assert.deepEqual(result.map((entry) => entry[0]), [9, 2, 8, 4]);

  const sleeps: number[] = [];
  await generateChunksSequentially({
    items: ['a', 'b'],
    completed: [new Uint8Array([9]), null],
    delayMs: 1000,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    request: async () => new Uint8Array([2]),
  });
  assert.deepEqual(sleeps, []);
});

test('tanpa delayMs tidak ada jeda, dan kegagalan menghentikan antrean', async () => {
  const sleeps: number[] = [];
  await generateChunksSequentially({
    items: ['a', 'b', 'c'],
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    request: async (_item, index) => new Uint8Array([index + 1]),
  });
  assert.deepEqual(sleeps, []);

  const events: string[] = [];
  await assert.rejects(
    generateChunksSequentially({
      items: ['a', 'b', 'c'],
      delayMs: 1000,
      sleep: async () => {
        events.push('tidur');
      },
      request: async (_item, index) => {
        events.push(`request:${index}`);
        if (index === 1) throw new Error('429');
        return new Uint8Array([index + 1]);
      },
    }),
    (error: unknown) => error instanceof ChunkedGenerationError && error.chunkIndex === 1
  );
  assert.deepEqual(events, ['request:0', 'tidur', 'request:1']);
});

test('batal di tengah jeda langsung berhenti dan hasil sukses tetap utuh', async () => {
  const controller = new AbortController();
  await assert.rejects(
    generateChunksSequentially({
      items: ['a', 'b', 'c'],
      // Jeda sungguhan yang panjang: test hanya cepat bila batal membangunkannya.
      delayMs: 60000,
      signal: controller.signal,
      request: async (_item, index) => new Uint8Array([index + 1]),
      onChunkComplete: () => {
        setTimeout(() => controller.abort(), 5);
      },
    }),
    (error: unknown) => {
      assert.ok(error instanceof ChunkedGenerationError);
      assert.equal(error.chunkIndex, 1);
      assert.deepEqual(error.completed, [new Uint8Array([1]), null, null]);
      assert.equal((error.originalError as { name?: string }).name, 'AbortError');
      return true;
    }
  );
});

test('sinyal yang sudah batal mencegah request pertama', async () => {
  const controller = new AbortController();
  controller.abort();
  let requests = 0;
  await assert.rejects(
    generateChunksSequentially({
      items: ['a'],
      signal: controller.signal,
      request: async () => {
        requests++;
        return new Uint8Array([1]);
      },
    }),
    (error: unknown) => error instanceof ChunkedGenerationError && error.chunkIndex === 0
  );
  assert.equal(requests, 0);
});
