import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FINISHING } from './audioFinishing';
import {
  PROJECTS_STORAGE_KEY,
  defaultProjectData,
  duplicateProject,
  loadProjects,
  newProject,
  parseProjectImport,
  saveProjects,
  serializeProject,
  type DialoqProject,
} from './projects';
import { DEFAULT_SPEAKER_CONFIGS } from './transcriptParser';
import { WORKSPACE_STORAGE_KEY } from './workspaceStorage';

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

const OPTIONS = {
  sampleTranscript: 'Speaker 1: Contoh.',
  migratedName: 'Proyekku',
  untitledName: 'Tanpa Judul',
};

const OLD_WORKSPACE = {
  transcript: 'Speaker 1: Halo Nek!\nSpeaker 2: Apa lagi?',
  speaker1Voice: 'Fenrir',
  speaker2Voice: 'Kore',
  speaker3Voice: 'Algenib',
  speaker1Style: 'excited kid',
  speaker2Style: 'firm grandmother',
  speaker3Style: 'gravelly neighbor',
  speed: 1.25,
};

test('tanpa data apa pun: satu proyek baru berisi sampel, lalu tersimpan', () => {
  const storage = createMemoryStorage();
  const { state, source } = loadProjects({ storage, ...OPTIONS });
  assert.equal(source, 'new');
  assert.equal(state.projects.length, 1);
  assert.equal(state.projects[0].name, 'Tanpa Judul');
  assert.equal(state.projects[0].data.transcript, OPTIONS.sampleTranscript);
  assert.equal(state.activeId, state.projects[0].id);
  assert.deepEqual(state.projects[0].data.speakers, DEFAULT_SPEAKER_CONFIGS);
  assert.equal(state.projects[0].data.speed, 1);
  assert.deepEqual(state.projects[0].data.finishing, DEFAULT_FINISHING);
  assert.ok(storage.getItem(PROJECTS_STORAGE_KEY));
});

test('migrasi workspace lama utuh dan key lama tidak disentuh', () => {
  const storage = createMemoryStorage();
  const rawOld = JSON.stringify(OLD_WORKSPACE);
  storage.setItem(WORKSPACE_STORAGE_KEY, rawOld);

  const { state, source } = loadProjects({ storage, ...OPTIONS });
  assert.equal(source, 'migrated');
  assert.equal(state.projects.length, 1);
  const project = state.projects[0];
  assert.equal(project.name, 'Proyekku');
  assert.equal(state.activeId, project.id);
  assert.equal(project.data.transcript, OLD_WORKSPACE.transcript);
  assert.deepEqual(project.data.speakers, [
    { speaker: 'Speaker 1', voiceName: 'Fenrir', defaultStyle: 'excited kid' },
    { speaker: 'Speaker 2', voiceName: 'Kore', defaultStyle: 'firm grandmother' },
    { speaker: 'Speaker 3', voiceName: 'Algenib', defaultStyle: 'gravelly neighbor' },
  ]);
  assert.equal(project.data.speed, 1.25);
  assert.deepEqual(project.data.finishing, DEFAULT_FINISHING);
  // Key lama persis seperti semula, state baru tersimpan di key-nya sendiri.
  assert.equal(storage.getItem(WORKSPACE_STORAGE_KEY), rawOld);
  assert.ok(storage.getItem(PROJECTS_STORAGE_KEY));

  // Muat kedua kalinya membaca proyek tersimpan, bukan migrasi ulang.
  const again = loadProjects({ storage, ...OPTIONS });
  assert.equal(again.source, 'stored');
  assert.equal(again.state.projects[0].id, project.id);
});

test('migrasi: voice asing dan style kosong jatuh ke default speaker itu', () => {
  const storage = createMemoryStorage();
  storage.setItem(
    WORKSPACE_STORAGE_KEY,
    JSON.stringify({
      ...OLD_WORKSPACE,
      speaker1Voice: 'VoiceTidakAda',
      speaker2Style: '   ',
      speed: undefined,
    })
  );
  const { state } = loadProjects({ storage, ...OPTIONS });
  const [s1, s2] = state.projects[0].data.speakers;
  assert.equal(s1.voiceName, DEFAULT_SPEAKER_CONFIGS[0].voiceName);
  assert.equal(s2.defaultStyle, DEFAULT_SPEAKER_CONFIGS[1].defaultStyle);
  assert.equal(state.projects[0].data.speed, 1);
});

test('proyek tersimpan dibaca kembali termasuk proyek aktifnya', () => {
  const storage = createMemoryStorage();
  const first = newProject('Satu', defaultProjectData('Speaker 1: Satu.'));
  const second = newProject('Dua', {
    ...defaultProjectData('Speaker 1: Dua.'),
    speed: 0.8,
    finishing: { normalize: true, trimSilence: false, fade: true },
  });
  saveProjects({ version: 1, activeId: second.id, projects: [first, second] }, storage);

  const { state, source } = loadProjects({ storage, ...OPTIONS });
  assert.equal(source, 'stored');
  assert.equal(state.activeId, second.id);
  assert.deepEqual(state.projects, [first, second]);
});

test('data tersimpan rusak tidak crash: jatuh ke migrasi, lalu ke baru', () => {
  const withOld = createMemoryStorage();
  withOld.setItem(PROJECTS_STORAGE_KEY, '{bukan-json');
  withOld.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(OLD_WORKSPACE));
  assert.equal(loadProjects({ storage: withOld, ...OPTIONS }).source, 'migrated');

  const alone = createMemoryStorage();
  alone.setItem(PROJECTS_STORAGE_KEY, JSON.stringify({ version: 1, projects: 'bukan-array' }));
  assert.equal(loadProjects({ storage: alone, ...OPTIONS }).source, 'new');

  const emptyProjects = createMemoryStorage();
  emptyProjects.setItem(
    PROJECTS_STORAGE_KEY,
    JSON.stringify({ version: 1, activeId: 'x', projects: [{ id: 'x' }] })
  );
  assert.equal(loadProjects({ storage: emptyProjects, ...OPTIONS }).source, 'new');
});

test('activeId menggantung diperbaiki tanpa membuang koleksi', () => {
  const storage = createMemoryStorage();
  const project = newProject('Satu', defaultProjectData('Speaker 1: Halo.'));
  storage.setItem(
    PROJECTS_STORAGE_KEY,
    JSON.stringify({ version: 1, activeId: 'sudah-dihapus', projects: [project] })
  );
  const { state, source } = loadProjects({ storage, ...OPTIONS });
  assert.equal(source, 'stored');
  assert.equal(state.activeId, project.id);
});

test('duplikat punya id baru dan data salinan dalam', () => {
  const original = newProject('Asli', defaultProjectData('Speaker 1: Halo.'));
  const copy = duplicateProject(original, 'Asli (salinan)');
  assert.notEqual(copy.id, original.id);
  assert.equal(copy.name, 'Asli (salinan)');
  copy.data.transcript = 'berubah';
  copy.data.speakers[0].voiceName = 'Kore';
  copy.data.finishing.fade = false;
  assert.equal(original.data.transcript, 'Speaker 1: Halo.');
  assert.equal(original.data.speakers[0].voiceName, DEFAULT_SPEAKER_CONFIGS[0].voiceName);
  assert.equal(original.data.finishing.fade, true);
});

test('export tidak pernah memuat API key atau field asing', () => {
  const project = newProject('Rahasia', defaultProjectData('Speaker 1: Halo.'));
  const polluted = {
    ...project,
    apiKey: 'AIzaRAHASIA',
    data: { ...project.data, apiKey: 'AIzaRAHASIA', geminiKey: 'AIzaRAHASIA' },
  } as unknown as DialoqProject;
  const text = serializeProject(polluted);
  assert.ok(!text.includes('AIzaRAHASIA'));
  assert.ok(!text.toLowerCase().includes('apikey'));
  const parsed = JSON.parse(text);
  assert.equal(parsed.format, 'dialoq-project');
  assert.equal(parsed.version, 1);
  assert.ok(Number.isFinite(Date.parse(parsed.exportedAt)));
  assert.deepEqual(Object.keys(parsed.project).sort(), ['data', 'name']);
});

test('import yang valid kembali utuh, speed dan finishing dinormalisasi', () => {
  const project = newProject('Film Pendek', {
    ...defaultProjectData('Speaker 1: Halo.\nSpeaker 2: Hai.'),
    speed: 1.2,
    finishing: { normalize: false, trimSilence: true, fade: false },
  });
  assert.deepEqual(parseProjectImport(serializeProject(project)), {
    name: 'Film Pendek',
    data: project.data,
  });

  const raw = JSON.parse(serializeProject(project));
  raw.project.data.speed = 9;
  raw.project.data.finishing = { normalize: false };
  const normalized = parseProjectImport(JSON.stringify(raw));
  assert.equal(normalized?.data.speed, 1.5);
  assert.deepEqual(normalized?.data.finishing, {
    normalize: false,
    trimSilence: true,
    fade: true,
  });
});

test('import menolak apa pun yang menyimpang', () => {
  const project = newProject('Film', defaultProjectData('Speaker 1: Halo.'));
  const mutate = (change: (raw: any) => void): string => {
    const raw = JSON.parse(serializeProject(project));
    change(raw);
    return JSON.stringify(raw);
  };

  assert.equal(parseProjectImport('bukan json'), null);
  assert.equal(parseProjectImport(mutate((r) => (r.format = 'format-lain'))), null);
  assert.equal(parseProjectImport(mutate((r) => (r.version = 2))), null);
  assert.equal(parseProjectImport(mutate((r) => (r.apiKey = 'AIzaX'))), null);
  assert.equal(parseProjectImport(mutate((r) => (r.project.name = '   '))), null);
  assert.equal(parseProjectImport(mutate((r) => (r.project.name = 'x'.repeat(81)))), null);
  assert.equal(
    parseProjectImport(mutate((r) => (r.project.data.transcript = 'x'.repeat(15001)))),
    null
  );
  assert.equal(
    parseProjectImport(mutate((r) => (r.project.data.speakers[0].voiceName = 'TidakAda'))),
    null
  );
  assert.equal(parseProjectImport(mutate((r) => r.project.data.speakers.pop())), null);
  assert.equal(
    parseProjectImport(mutate((r) => (r.project.data.speakers[1].speaker = 'Speaker 1'))),
    null
  );
  assert.equal(
    parseProjectImport(mutate((r) => (r.project.data.speakers[0].defaultStyle = 'x'.repeat(501)))),
    null
  );
  assert.equal(parseProjectImport('x'.repeat(256 * 1024 + 1)), null);
});

test('storage yang melempar tidak menggagalkan simpan atau muat', () => {
  const broken = {
    getItem: () => {
      throw new Error('ditolak');
    },
    setItem: () => {
      throw new Error('kuota habis');
    },
    removeItem: () => {},
  };
  const { state, source } = loadProjects({ storage: broken, ...OPTIONS });
  assert.equal(source, 'new');
  assert.doesNotThrow(() => saveProjects(state, broken));
});
