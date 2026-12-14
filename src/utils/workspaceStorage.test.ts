import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSPACE_STORAGE_KEY,
  clearStoredWorkspace,
  loadStoredWorkspace,
  saveStoredWorkspace,
  type StoredWorkspace,
} from './workspaceStorage';

function createMemoryStorage(): Map<string, string> & Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const store = new Map<string, string>();
  return Object.assign(store, {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  });
}

const SAMPLE: StoredWorkspace = {
  transcript: 'Speaker 1: Halo Nek!',
  speaker1Voice: 'Puck',
  speaker2Voice: 'Leda',
  speaker3Voice: 'Charon',
  speaker1Style: 'casual, witty young Indonesian storyteller',
  speaker2Style: 'calm, deadpan elderly grandmother',
  speaker3Style: 'calm, firm middle-aged father figure',
};

test('saves and loads workspace round-trip', () => {
  const storage = createMemoryStorage();
  saveStoredWorkspace(SAMPLE, storage);
  assert.deepEqual(loadStoredWorkspace(storage), SAMPLE);
});

test('returns null when nothing is stored', () => {
  const storage = createMemoryStorage();
  assert.equal(loadStoredWorkspace(storage), null);
});

test('returns null on corrupt JSON instead of throwing', () => {
  const storage = createMemoryStorage();
  storage.setItem(WORKSPACE_STORAGE_KEY, '{bukan-json');
  assert.equal(loadStoredWorkspace(storage), null);
});

test('clear removes the stored workspace', () => {
  const storage = createMemoryStorage();
  saveStoredWorkspace(SAMPLE, storage);
  clearStoredWorkspace(storage);
  assert.equal(loadStoredWorkspace(storage), null);
});

test('speed ikut tersimpan dan workspace lama tanpa speed tetap terbaca', () => {
  const storage = createMemoryStorage();
  saveStoredWorkspace({ ...SAMPLE, speed: 1.25 }, storage);
  assert.equal(loadStoredWorkspace(storage)?.speed, 1.25);
  saveStoredWorkspace(SAMPLE, storage);
  assert.equal(loadStoredWorkspace(storage)?.speed, undefined);
});
