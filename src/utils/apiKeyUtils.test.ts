import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearStoredApiKey,
  GEMINI_API_KEY_STORAGE_KEY,
  isInvalidApiKeyError,
  loadStoredApiKey,
  saveStoredApiKey,
} from './apiKeyUtils';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

test('saves, loads, and clears Gemini API key in storage', () => {
  const storage = createMemoryStorage();
  assert.equal(loadStoredApiKey(storage), '');

  saveStoredApiKey('  AIzaSyTestKey123  ', storage);
  assert.equal(storage.getItem(GEMINI_API_KEY_STORAGE_KEY), 'AIzaSyTestKey123');
  assert.equal(loadStoredApiKey(storage), 'AIzaSyTestKey123');

  clearStoredApiKey(storage);
  assert.equal(loadStoredApiKey(storage), '');
});

test('saving blank key removes entry from storage', () => {
  const storage = createMemoryStorage();
  saveStoredApiKey('AIzaSyTestKey123', storage);
  saveStoredApiKey('   ', storage);
  assert.equal(loadStoredApiKey(storage), '');
});

test('detects invalid or unauthorized API key errors', () => {
  assert.equal(isInvalidApiKeyError({ status: 401, message: 'Unauthorized' }), true);
  assert.equal(isInvalidApiKeyError({ status: 403, message: 'Forbidden' }), true);
  assert.equal(
    isInvalidApiKeyError({
      status: 400,
      message: 'API key not valid. Please pass a valid API key. API_KEY_INVALID',
    }),
    true
  );
  assert.equal(isInvalidApiKeyError({ status: 500, message: 'Internal error' }), false);
});
