import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CUSTOM_PRESETS,
  PRESETS_STORAGE_KEY,
  createPreset,
  getBuiltinPresets,
  loadCustomPresets,
  saveCustomPresets,
} from './presets';
import { PREBUILT_VOICES } from './transcriptParser';

function createMemoryStorage(): Map<string, string> &
  Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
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

test('enam preset bawaan valid di kedua bahasa', () => {
  const id = getBuiltinPresets('id');
  const en = getBuiltinPresets('en');
  assert.equal(id.length, 6);
  assert.deepEqual(
    id.map((preset) => preset.id),
    en.map((preset) => preset.id)
  );
  assert.equal(new Set(id.map((preset) => preset.id)).size, 6);
  for (const [index, preset] of id.entries()) {
    assert.equal(preset.builtin, true);
    assert.ok(PREBUILT_VOICES.some((voice) => voice.name === preset.voiceName), preset.id);
    assert.ok(preset.name.trim() && en[index].name.trim());
    assert.notEqual(preset.name, en[index].name);
    // Style sama di semua locale: itu arahan yang dikirim ke Gemini.
    assert.equal(preset.style, en[index].style);
    assert.ok(preset.style.length > 0 && preset.style.length <= 500);
  }
});

test('preset simpanan round-trip dan bawaan tidak ikut tersimpan', () => {
  const storage = createMemoryStorage();
  const custom = createPreset('  Raka  ', 'Fenrir', '  excitable young hero  ');
  assert.equal(custom.name, 'Raka');
  assert.equal(custom.style, 'excitable young hero');
  saveCustomPresets([custom, ...getBuiltinPresets('id')], storage);
  assert.deepEqual(loadCustomPresets(storage), [custom]);
});

test('batas 40 preset simpanan ditegakkan saat simpan dan muat', () => {
  const storage = createMemoryStorage();
  const many = Array.from({ length: 45 }, (_, i) => createPreset(`Karakter ${i}`, 'Puck', 'casual'));
  saveCustomPresets(many, storage);
  assert.equal(loadCustomPresets(storage).length, MAX_CUSTOM_PRESETS);

  storage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(many));
  assert.equal(loadCustomPresets(storage).length, MAX_CUSTOM_PRESETS);
});

test('entri rusak dibuang saat muat, JSON rusak jadi daftar kosong', () => {
  const storage = createMemoryStorage();
  const good = createPreset('Sinta', 'Leda', 'youthful and bright');
  storage.setItem(
    PRESETS_STORAGE_KEY,
    JSON.stringify([
      good,
      { ...good, id: 'lain', voiceName: 'TidakAda' },
      { ...good, id: '' },
      { ...good, id: 'tanpa-nama', name: '  ' },
      { ...good, id: 'style-panjang', style: 'x'.repeat(501) },
      good, // id dobel
      'bukan-objek',
    ])
  );
  assert.deepEqual(loadCustomPresets(storage), [good]);

  storage.setItem(PRESETS_STORAGE_KEY, '{rusak');
  assert.deepEqual(loadCustomPresets(storage), []);
  assert.deepEqual(loadCustomPresets(createMemoryStorage()), []);
});
