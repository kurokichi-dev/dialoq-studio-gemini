import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTemplate,
  buildCustomTemplateFromWorkspace,
  BUILTIN_TEMPLATES,
  CUSTOM_TEMPLATES_STORAGE_KEY,
  deleteCustomTemplate,
  loadCustomTemplates,
  MAX_CUSTOM_TEMPLATES,
  resolveBuiltinTemplate,
  resolveCustomTemplates,
  saveCustomTemplate,
  type CustomTemplate,
} from './dialogTemplates';
import {
  DEFAULT_SPEAKER_1_VOICE,
  DEFAULT_SPEAKER_2_VOICE,
  DEFAULT_SPEAKER_3_VOICE,
  type SpeakerConfig,
} from './transcriptParser';

const SPEAKERS: SpeakerConfig[] = [
  { speaker: 'Speaker 1', voiceName: 'Puck', defaultStyle: 'style one' },
  { speaker: 'Speaker 2', voiceName: 'Leda', defaultStyle: 'style two' },
  { speaker: 'Speaker 3', voiceName: 'Charon', defaultStyle: '' },
];

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    store,
    storage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
}

function makeCustom(name = 'Adegan Tes', transcript = 'Speaker 1: Halo.'): CustomTemplate {
  return {
    id: 'custom-test-1',
    name,
    transcript,
    speakers: [
      { speaker: 'Speaker 1', voiceName: 'Puck', defaultStyle: 'style one' },
      { speaker: 'Speaker 2', voiceName: 'Leda', defaultStyle: 'style two' },
      { speaker: 'Speaker 3', voiceName: 'Charon', defaultStyle: '' },
    ],
  };
}

test('template bawaan: 4 template, id unik, transkrip dua bahasa berisi label speaker', () => {
  assert.equal(BUILTIN_TEMPLATES.length, 4);
  const ids = new Set(BUILTIN_TEMPLATES.map((t) => t.id));
  assert.equal(ids.size, 4, 'id template bawaan harus unik');
  for (const template of BUILTIN_TEMPLATES) {
    assert.ok(template.transcript.id.includes('Speaker 1:'), `${template.id} tanpa Speaker 1: (id)`);
    assert.ok(template.transcript.en.includes('Speaker 1:'), `${template.id} tanpa Speaker 1: (en)`);
    assert.equal(template.speakers.length, 3, `${template.id} harus membawa 3 konfigurasi speaker`);
  }
});

test('resolveBuiltinTemplate: nama diterjemahkan, transkrip mengikuti locale', () => {
  const template = BUILTIN_TEMPLATES[0];
  const fakeT = (key: string) => `TR:${key}`;
  const id = resolveBuiltinTemplate(template, 'id', fakeT);
  const en = resolveBuiltinTemplate(template, 'en', fakeT);
  assert.equal(id.name, `TR:${template.nameKey}`);
  assert.equal(id.transcript, template.transcript.id);
  assert.equal(en.transcript, template.transcript.en);
  assert.equal(id.builtin, true);
});

test('applyTemplate mengembalikan transkrip + konfigurasi speaker', () => {
  const resolved = resolveBuiltinTemplate(BUILTIN_TEMPLATES[1], 'id', (k) => k);
  const applied = applyTemplate(resolved);
  assert.equal(applied.transcript, BUILTIN_TEMPLATES[1].transcript.id);
  assert.equal(applied.speakers.length, 3);
  assert.equal(applied.speakers[0].speaker, 'Speaker 1');
  assert.equal(applied.speakers[0].voiceName, 'Puck');
});

test('simpan lalu muat template sendiri (round-trip localStorage)', () => {
  const { storage } = memoryStorage();
  assert.deepEqual(loadCustomTemplates(storage), []);
  const saved = saveCustomTemplate(makeCustom(), storage);
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  assert.equal(saved.templates.length, 1);
  assert.equal(saved.templates[0].name, 'Adegan Tes');
  assert.deepEqual(loadCustomTemplates(storage), saved.templates);
});

test('simpan template tanpa nama atau tanpa transkrip ditolak dengan kode error', () => {
  const { storage } = memoryStorage();
  const noName = saveCustomTemplate(makeCustom('   '), storage);
  assert.equal(noName.ok, false);
  if (noName.ok) return;
  assert.equal(noName.error, 'empty-name');

  const noTranscript = saveCustomTemplate(makeCustom('Ada Nama', '   '), storage);
  assert.equal(noTranscript.ok, false);
  if (noTranscript.ok) return;
  assert.equal(noTranscript.error, 'empty-transcript');
  assert.deepEqual(loadCustomTemplates(storage), []);
});

test('batas template simpanan ditegakkan', () => {
  const { storage } = memoryStorage();
  for (let i = 0; i < MAX_CUSTOM_TEMPLATES; i++) {
    const result = saveCustomTemplate(
      makeCustom(`Template ${i + 1}`, `Speaker 1: Baris ${i + 1}.`),
      storage
    );
    assert.equal(result.ok, true, `template ke-${i + 1} seharusnya tersimpan`);
  }
  const over = saveCustomTemplate(makeCustom('Satu Lagi'), storage);
  assert.equal(over.ok, false);
  if (over.ok) return;
  assert.equal(over.error, 'limit-reached');
  assert.equal(over.templates.length, MAX_CUSTOM_TEMPLATES);
});

test('hapus template simpanan berdasarkan id', () => {
  const { storage } = memoryStorage();
  saveCustomTemplate(makeCustom('Satu'), storage);
  const second = { ...makeCustom('Dua'), id: 'custom-test-2' };
  saveCustomTemplate(second, storage);
  assert.equal(loadCustomTemplates(storage).length, 2);

  const remaining = deleteCustomTemplate('custom-test-1', storage);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, 'custom-test-2');
  assert.deepEqual(loadCustomTemplates(storage), remaining);
});

test('muat template rusak: entri malformed dibuang, voice tak dikenal jatuh ke default', () => {
  const { store, storage } = memoryStorage();
  const good = makeCustom('Bagus');
  const badVoice = {
    ...makeCustom('Voice Aneh'),
    id: 'custom-bad-voice',
    speakers: [
      { speaker: 'Speaker 1', voiceName: 'TidakAda', defaultStyle: '' },
      { speaker: 'Speaker 2', voiceName: 'Leda', defaultStyle: '' },
      { speaker: 'Speaker 3', voiceName: 'Charon', defaultStyle: '' },
    ],
  };
  store.set(
    CUSTOM_TEMPLATES_STORAGE_KEY,
    JSON.stringify([good, badVoice, { name: 'tanpa id' }, 'bukan objek', null])
  );
  const loaded = loadCustomTemplates(storage);
  assert.equal(loaded.length, 2);
  const fixed = loaded.find((t) => t.id === 'custom-bad-voice');
  assert.equal(fixed?.speakers[0].voiceName, DEFAULT_SPEAKER_1_VOICE);

  // JSON rusak total -> daftar kosong, bukan throw.
  store.set(CUSTOM_TEMPLATES_STORAGE_KEY, '{bukan json');
  assert.deepEqual(loadCustomTemplates(storage), []);
});

test('buildCustomTemplateFromWorkspace memetakan 3 speaker dari workspace', () => {
  const built = buildCustomTemplateFromWorkspace({
    name: '  Adegan Baru  ',
    transcript: 'Speaker 2: Hai.',
    speakers: SPEAKERS,
  });
  assert.equal(built.name, 'Adegan Baru');
  assert.equal(built.transcript, 'Speaker 2: Hai.');
  assert.equal(built.speakers[1].voiceName, DEFAULT_SPEAKER_2_VOICE);
  assert.equal(built.speakers[2].voiceName, DEFAULT_SPEAKER_3_VOICE);
  assert.ok(built.id.startsWith('custom-'));
});

test('resolveCustomTemplates mempertahankan nama apa adanya', () => {
  const resolved = resolveCustomTemplates([makeCustom('Nama Saya')]);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].name, 'Nama Saya');
  assert.equal(resolved[0].builtin, false);
});
