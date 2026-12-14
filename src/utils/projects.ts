import {
  DEFAULT_FINISHING,
  normalizeFinishing,
  type FinishingSettings,
} from './audioFinishing';
import {
  DEFAULT_SPEAKER_CONFIGS,
  PREBUILT_VOICES,
  SPEAKERS,
  TRANSCRIPT_MAX_CHARS,
  type SpeakerConfig,
  type SpeakerId,
} from './transcriptParser';
import { normalizeSpeed } from './wavAudio';
import { loadStoredWorkspace } from './workspaceStorage';

/**
 * Proyek Dialoq: banyak naskah tersimpan di localStorage, satu aktif.
 *
 * Polanya sama seperti workspaceStorage/dialogTemplates: storage bisa
 * di-inject untuk test dan kegagalan storage ditelan. Workspace lama
 * (`dialoq_workspace_v1`) dimigrasi jadi proyek pertama tanpa menghapus
 * atau mengubah key lamanya, jadi versi lama aplikasi tetap bisa membacanya.
 *
 * API key tidak pernah masuk ke sini: data proyek hanya naskah, speaker,
 * speed, dan finishing — dan export menyusun ulang field-nya satu per satu
 * supaya tidak ada field lain yang ikut bocor.
 */

export interface ProjectData {
  transcript: string;
  speakers: SpeakerConfig[];
  speed: number;
  finishing: FinishingSettings;
}

export interface DialoqProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  data: ProjectData;
}

export interface ProjectsState {
  version: 1;
  activeId: string;
  projects: DialoqProject[];
}

export const PROJECTS_STORAGE_KEY = 'dialoq_projects_v1';

const PROJECT_NAME_MAX_CHARS = 80;
const SPEAKER_STYLE_MAX_CHARS = 500;
const PROJECT_IMPORT_MAX_BYTES = 256 * 1024;

type ProjectsStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): ProjectsStorage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

function createProjectId(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `project-${random}`;
}

function copyProjectData(data: ProjectData): ProjectData {
  return {
    transcript: data.transcript,
    speakers: data.speakers.map((speaker) => ({ ...speaker })),
    speed: data.speed,
    finishing: { ...data.finishing },
  };
}

export function defaultProjectData(transcript: string): ProjectData {
  return {
    transcript,
    speakers: DEFAULT_SPEAKER_CONFIGS.map((speaker) => ({ ...speaker })),
    speed: 1,
    finishing: { ...DEFAULT_FINISHING },
  };
}

export function newProject(name: string, data: ProjectData): DialoqProject {
  const now = Date.now();
  return {
    id: createProjectId(),
    name: name.trim(),
    createdAt: now,
    updatedAt: now,
    data: copyProjectData(data),
  };
}

export function duplicateProject(project: DialoqProject, name: string): DialoqProject {
  const now = Date.now();
  return {
    id: createProjectId(),
    name: name.trim(),
    createdAt: now,
    updatedAt: now,
    data: copyProjectData(project.data),
  };
}

export function saveProjects(
  state: ProjectsState,
  storage: ProjectsStorage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function defaultSpeaker(speaker: SpeakerId): SpeakerConfig {
  return DEFAULT_SPEAKER_CONFIGS.find((entry) => entry.speaker === speaker) ?? {
    speaker,
    voiceName: PREBUILT_VOICES[0].name,
    defaultStyle: '',
  };
}

/**
 * Sanitasi speaker dari storage kita sendiri: harus tepat tiga speaker yang
 * dikenal, voice asing (katalog berubah) jatuh ke default speaker itu —
 * pola yang sama seperti dialogTemplates. Urutan dikembalikan kanonik.
 */
function sanitizeStoredSpeakers(raw: unknown): SpeakerConfig[] | null {
  if (!Array.isArray(raw) || raw.length !== SPEAKERS.length) return null;
  const bySpeaker = new Map<SpeakerId, SpeakerConfig>();
  for (const entry of raw) {
    if (!isRecord(entry)) return null;
    const speaker = SPEAKERS.find((id) => id === entry.speaker);
    if (!speaker || bySpeaker.has(speaker)) return null;
    if (typeof entry.defaultStyle !== 'string') return null;
    bySpeaker.set(speaker, {
      speaker,
      voiceName: PREBUILT_VOICES.some((voice) => voice.name === entry.voiceName)
        ? (entry.voiceName as string)
        : defaultSpeaker(speaker).voiceName,
      defaultStyle: entry.defaultStyle,
    });
  }
  return SPEAKERS.map((speaker) => bySpeaker.get(speaker) as SpeakerConfig);
}

function sanitizeStoredProject(raw: unknown): DialoqProject | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (!isRecord(raw.data) || typeof raw.data.transcript !== 'string') return null;
  const speakers = sanitizeStoredSpeakers(raw.data.speakers);
  if (!speakers) return null;

  const now = Date.now();
  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) && raw.createdAt > 0
      ? raw.createdAt
      : now;
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
      ? raw.updatedAt
      : createdAt;

  return {
    id: raw.id.trim(),
    name: raw.name.trim(),
    createdAt,
    updatedAt,
    data: {
      // Naskah disimpan apa adanya, termasuk yang melewati batas generate:
      // itu draf pengguna, bukan alasan membuang proyeknya.
      transcript: raw.data.transcript,
      speakers,
      speed: normalizeSpeed(raw.data.speed),
      finishing: normalizeFinishing(raw.data.finishing),
    },
  };
}

function loadStoredProjects(storage: ProjectsStorage): ProjectsState | null {
  try {
    const raw = storage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.projects)) {
      return null;
    }
    const projects: DialoqProject[] = [];
    const seen = new Set<string>();
    for (const entry of parsed.projects) {
      const project = sanitizeStoredProject(entry);
      if (!project || seen.has(project.id)) continue;
      seen.add(project.id);
      projects.push(project);
    }
    if (projects.length === 0) return null;
    // activeId wajib menunjuk proyek yang ada; yang menggantung diperbaiki
    // ke proyek pertama, bukan alasan membuang seluruh koleksi.
    const activeId =
      typeof parsed.activeId === 'string' && seen.has(parsed.activeId)
        ? parsed.activeId
        : projects[0].id;
    return { version: 1, activeId, projects };
  } catch {
    // JSON rusak / storage tidak bisa dibaca: jatuh ke migrasi atau baru.
    return null;
  }
}

export function loadProjects(options: {
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  sampleTranscript: string;
  migratedName: string;
  untitledName: string;
}): { state: ProjectsState; source: 'stored' | 'migrated' | 'new' } {
  const storage = options.storage ?? defaultStorage();

  if (storage) {
    const stored = loadStoredProjects(storage);
    if (stored) return { state: stored, source: 'stored' };

    const workspace = loadStoredWorkspace(storage);
    if (workspace) {
      const voices = [workspace.speaker1Voice, workspace.speaker2Voice, workspace.speaker3Voice];
      const styles = [workspace.speaker1Style, workspace.speaker2Style, workspace.speaker3Style];
      const project = newProject(options.migratedName, {
        transcript: workspace.transcript,
        speakers: SPEAKERS.map((speaker, index) => {
          const fallback = defaultSpeaker(speaker);
          return {
            speaker,
            voiceName: PREBUILT_VOICES.some((voice) => voice.name === voices[index])
              ? voices[index]
              : fallback.voiceName,
            defaultStyle: styles[index].trim() ? styles[index] : fallback.defaultStyle,
          };
        }),
        speed: normalizeSpeed(workspace.speed),
        finishing: { ...DEFAULT_FINISHING },
      });
      const state: ProjectsState = { version: 1, activeId: project.id, projects: [project] };
      // Key lama sengaja tidak dihapus/diubah.
      saveProjects(state, storage);
      return { state, source: 'migrated' };
    }
  }

  const project = newProject(
    options.untitledName,
    defaultProjectData(options.sampleTranscript)
  );
  const state: ProjectsState = { version: 1, activeId: project.id, projects: [project] };
  if (storage) saveProjects(state, storage);
  return { state, source: 'new' };
}

/**
 * Export satu proyek sebagai JSON. Field disusun eksplisit satu per satu —
 * API key memang tidak ada di data proyek, dan field asing apa pun yang
 * menempel di objek runtime tidak ikut keluar.
 */
export function serializeProject(project: DialoqProject): string {
  return JSON.stringify(
    {
      format: 'dialoq-project',
      version: 1,
      exportedAt: new Date().toISOString(),
      project: {
        name: project.name,
        data: {
          transcript: project.data.transcript,
          speakers: project.data.speakers.map((speaker) => ({
            speaker: speaker.speaker,
            voiceName: speaker.voiceName,
            defaultStyle: speaker.defaultStyle,
          })),
          speed: project.data.speed,
          finishing: {
            normalize: project.data.finishing.normalize,
            trimSilence: project.data.finishing.trimSilence,
            fade: project.data.finishing.fade,
          },
        },
      },
    },
    null,
    2
  );
}

function hasExactKeys(record: Record<string, unknown>, keys: string[]): boolean {
  const actual = Object.keys(record);
  return actual.length === keys.length && keys.every((key) => key in record);
}

/**
 * Import file proyek dari luar — ketat, karena ini input tak tepercaya.
 * Format/versi dan bentuk field harus persis seperti export kita; apa pun
 * yang menyimpang (termasuk field tambahan) menghasilkan null. Hanya speed
 * dan finishing yang dinormalisasi, sesuai kontraknya.
 */
export function parseProjectImport(
  text: string
): { name: string; data: ProjectData } | null {
  if (typeof text !== 'string' || text.length > PROJECT_IMPORT_MAX_BYTES) return null;
  if (new TextEncoder().encode(text).length > PROJECT_IMPORT_MAX_BYTES) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (!hasExactKeys(parsed, ['format', 'version', 'exportedAt', 'project'])) return null;
  if (parsed.format !== 'dialoq-project' || parsed.version !== 1) return null;
  if (typeof parsed.exportedAt !== 'string' || !Number.isFinite(Date.parse(parsed.exportedAt))) {
    return null;
  }
  if (!isRecord(parsed.project) || !hasExactKeys(parsed.project, ['name', 'data'])) return null;

  const { name, data } = parsed.project;
  if (typeof name !== 'string') return null;
  const trimmedName = name.trim();
  if (trimmedName.length < 1 || trimmedName.length > PROJECT_NAME_MAX_CHARS) return null;

  if (!isRecord(data)) return null;
  if (!hasExactKeys(data, ['transcript', 'speakers', 'speed', 'finishing'])) return null;
  if (typeof data.transcript !== 'string' || data.transcript.length > TRANSCRIPT_MAX_CHARS) {
    return null;
  }
  if (!Array.isArray(data.speakers) || data.speakers.length !== SPEAKERS.length) return null;

  const bySpeaker = new Map<SpeakerId, SpeakerConfig>();
  for (const entry of data.speakers) {
    if (!isRecord(entry)) return null;
    if (!hasExactKeys(entry, ['speaker', 'voiceName', 'defaultStyle'])) return null;
    const speaker = SPEAKERS.find((id) => id === entry.speaker);
    if (!speaker || bySpeaker.has(speaker)) return null;
    if (!PREBUILT_VOICES.some((voice) => voice.name === entry.voiceName)) return null;
    if (
      typeof entry.defaultStyle !== 'string' ||
      entry.defaultStyle.length > SPEAKER_STYLE_MAX_CHARS
    ) {
      return null;
    }
    bySpeaker.set(speaker, {
      speaker,
      voiceName: entry.voiceName as string,
      defaultStyle: entry.defaultStyle,
    });
  }

  return {
    name: trimmedName,
    data: {
      transcript: data.transcript,
      speakers: SPEAKERS.map((speaker) => bySpeaker.get(speaker) as SpeakerConfig),
      speed: normalizeSpeed(data.speed),
      finishing: normalizeFinishing(data.finishing),
    },
  };
}
