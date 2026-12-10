import type { MessageKey } from './i18n';
import type { Locale } from './i18n';
import {
  DEFAULT_SPEAKER_1_STYLE,
  DEFAULT_SPEAKER_1_VOICE,
  DEFAULT_SPEAKER_2_STYLE,
  DEFAULT_SPEAKER_2_VOICE,
  DEFAULT_SPEAKER_3_STYLE,
  DEFAULT_SPEAKER_3_VOICE,
  PREBUILT_VOICES,
  type SpeakerConfig,
  type SpeakerId,
} from './transcriptParser';

/**
 * Logika murni fitur "Template dialog" — tanpa DOM, tanpa React, supaya
 * bisa diuji langsung dengan node:test.
 *
 * Template = nama + isi transkrip + pengaturan suara tiap speaker.
 * Memakai template mengisi transkrip dan pengaturan speaker sekaligus;
 * pengguna tetap bisa mengedit sesudahnya.
 *
 * Template bawaan (built-in) namanya mengikuti locale aktif dan tidak bisa
 * dihapus. Template simpanan pengguna tersimpan di localStorage dengan
 * nama apa adanya (tidak diterjemahkan).
 */

export interface TemplateSpeakerSettings {
  speaker: SpeakerId;
  voiceName: string;
  defaultStyle: string;
}

export interface BuiltinTemplate {
  id: string;
  nameKey: MessageKey;
  transcript: Record<Locale, string>;
  speakers: TemplateSpeakerSettings[];
}

export interface CustomTemplate {
  id: string;
  name: string;
  transcript: string;
  speakers: TemplateSpeakerSettings[];
}

/** Bentuk template setelah nama + transkrip diselesaikan per locale. */
export interface ResolvedTemplate {
  id: string;
  name: string;
  transcript: string;
  speakers: TemplateSpeakerSettings[];
  builtin: boolean;
}

function fullSpeakers(
  s1: TemplateSpeakerSettings,
  s2: TemplateSpeakerSettings,
  s3: TemplateSpeakerSettings
): TemplateSpeakerSettings[] {
  return [s1, s2, s3];
}

function defaultsWith(
  overrides: Partial<Record<SpeakerId, Partial<TemplateSpeakerSettings>>>
): TemplateSpeakerSettings[] {
  const base: TemplateSpeakerSettings[] = [
    { speaker: 'Speaker 1', voiceName: DEFAULT_SPEAKER_1_VOICE, defaultStyle: DEFAULT_SPEAKER_1_STYLE },
    { speaker: 'Speaker 2', voiceName: DEFAULT_SPEAKER_2_VOICE, defaultStyle: DEFAULT_SPEAKER_2_STYLE },
    { speaker: 'Speaker 3', voiceName: DEFAULT_SPEAKER_3_VOICE, defaultStyle: DEFAULT_SPEAKER_3_STYLE },
  ];
  return base.map((entry) => ({ ...entry, ...(overrides[entry.speaker] ?? {}) }));
}

/**
 * Template bawaan — 4 pola dialog yang umum untuk naskah film/pendek:
 * perkenalan dua orang, perdebatan ringan, narasi satu suara, dan
 * perpisahan. Transkrip tersedia di kedua bahasa; voice dan style
 * memakai identifier/prompt yang sama di semua locale.
 */
export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  {
    id: 'builtin-perkenalan',
    nameKey: 'templateNameIntro',
    transcript: {
      id: `Speaker 1: Halo! Kenalin, aku Raka. Baru pindah ke sini minggu lalu.
Speaker 2: Hai Raka! Aku Sinta. Selamat datang ya, semoga betah di sini.`,
      en: `Speaker 1: Hi! I'm Raka. I just moved here last week.
Speaker 2: Hi Raka! I'm Sinta. Welcome, hope you settle in well.`,
    },
    speakers: defaultsWith({
      'Speaker 1': { voiceName: 'Puck', defaultStyle: 'cheerful young man introducing himself' },
      'Speaker 2': { voiceName: 'Leda', defaultStyle: 'warm, friendly young woman welcoming a newcomer' },
    }),
  },
  {
    id: 'builtin-perdebatan',
    nameKey: 'templateNameDebate',
    transcript: {
      id: `Speaker 1: Menurutku, kopi tubruk tetap yang paling nikmat. Tidak ada tandingannya.
Speaker 2: Ah, masa sih? Kopi susu gula aren jauh lebih enak, apalagi diminum dingin-dingin.`,
      en: `Speaker 1: In my opinion, tubruk coffee is still the best. Nothing beats it.
Speaker 2: Oh really? Palm sugar milk coffee is way better, especially served cold.`,
    },
    speakers: defaultsWith({
      'Speaker 1': { voiceName: 'Puck', defaultStyle: 'firm, argumentative young man' },
      'Speaker 2': { voiceName: 'Leda', defaultStyle: 'playful, teasing young woman' },
    }),
  },
  {
    id: 'builtin-narasi',
    nameKey: 'templateNameNarration',
    transcript: {
      id: `Speaker 1: Pada suatu malam yang sunyi, jam di dinding tiba-tiba berhenti. Jarumnya terpaku di angka tujuh lewat tujuh menit, dan tidak bergerak lagi.`,
      en: `Speaker 1: On a quiet night, the clock on the wall suddenly stopped. Its hands froze at seven past seven, and never moved again.`,
    },
    speakers: defaultsWith({
      'Speaker 1': { voiceName: 'Charon', defaultStyle: 'calm storyteller narrating a mystery' },
    }),
  },
  {
    id: 'builtin-perpisahan',
    nameKey: 'templateNameFarewell',
    transcript: {
      id: `Speaker 1: Jadi, besok kamu benar-benar berangkat? <short pause> Jaga dirimu baik-baik ya.
Speaker 2: Iya. Terima kasih untuk semuanya. Kita pasti ketemu lagi.`,
      en: `Speaker 1: So, you're really leaving tomorrow? <short pause> Take good care of yourself.
Speaker 2: Yes. Thank you for everything. We'll meet again for sure.`,
    },
    speakers: defaultsWith({
      'Speaker 1': { voiceName: 'Puck', defaultStyle: 'gentle, slightly sad young man saying goodbye' },
      'Speaker 2': { voiceName: 'Leda', defaultStyle: 'warm, emotional young woman saying goodbye' },
    }),
  },
];

/** Selesaikan nama + transkrip template bawaan untuk locale aktif. */
export function resolveBuiltinTemplate(
  template: BuiltinTemplate,
  locale: Locale,
  translate: (key: MessageKey) => string
): ResolvedTemplate {
  return {
    id: template.id,
    name: translate(template.nameKey),
    transcript: template.transcript[locale],
    speakers: template.speakers,
    builtin: true,
  };
}

/** Ubah template simpanan ke bentuk resolved (nama apa adanya). */
export function resolveCustomTemplates(
  custom: CustomTemplate[]
): ResolvedTemplate[] {
  return custom.map((template) => ({
    id: template.id,
    name: template.name,
    transcript: template.transcript,
    speakers: template.speakers,
    builtin: false,
  }));
}

/**
 * Hasil memakai template: transkrip + konfigurasi speaker baru.
 * Dipakai App untuk mengisi editor — turn style per baris lama dibuang
 * pemanggil karena ID turn berubah mengikuti isi baru.
 */
export function applyTemplate(template: ResolvedTemplate): {
  transcript: string;
  speakers: SpeakerConfig[];
} {
  return {
    transcript: template.transcript,
    speakers: template.speakers.map((s) => ({
      speaker: s.speaker,
      voiceName: s.voiceName,
      defaultStyle: s.defaultStyle,
    })),
  };
}

export const CUSTOM_TEMPLATES_STORAGE_KEY = 'dialoq_custom_templates_v1';

/** Batas template simpanan — cukup untuk koleksi pribadi tanpa membengkak. */
export const MAX_CUSTOM_TEMPLATES = 20;

type TemplateStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): TemplateStorage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

/** ID unik template simpanan — tanpa dependensi. */
export function createCustomTemplateId(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `custom-${random}`;
}

/** Sanitasi satu entri template simpanan; entri rusak dibuang (null). */
function sanitizeCustomTemplate(raw: unknown): CustomTemplate | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const item = raw as Partial<CustomTemplate>;
  if (typeof item.id !== 'string' || !item.id.trim()) return null;
  if (typeof item.name !== 'string' || !item.name.trim()) return null;
  if (typeof item.transcript !== 'string' || !item.transcript.trim()) return null;
  if (!Array.isArray(item.speakers) || item.speakers.length !== 3) return null;

  const speakers: TemplateSpeakerSettings[] = [];
  for (const entry of item.speakers as Array<Partial<TemplateSpeakerSettings>>) {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      (entry.speaker !== 'Speaker 1' &&
        entry.speaker !== 'Speaker 2' &&
        entry.speaker !== 'Speaker 3')
    ) {
      return null;
    }
    // Voice tidak dikenal (mis. katalog berubah) jatuh ke default speaker itu.
    const fallback =
      entry.speaker === 'Speaker 1'
        ? DEFAULT_SPEAKER_1_VOICE
        : entry.speaker === 'Speaker 2'
          ? DEFAULT_SPEAKER_2_VOICE
          : DEFAULT_SPEAKER_3_VOICE;
    const voiceName = PREBUILT_VOICES.some((v) => v.name === entry.voiceName)
      ? (entry.voiceName as string)
      : fallback;
    speakers.push({
      speaker: entry.speaker,
      voiceName,
      defaultStyle:
        typeof entry.defaultStyle === 'string' ? entry.defaultStyle : '',
    });
  }

  return {
    id: item.id.trim(),
    name: item.name.trim(),
    transcript: item.transcript,
    speakers,
  };
}

export function loadCustomTemplates(
  storage: TemplateStorage | undefined = defaultStorage()
): CustomTemplate[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeCustomTemplate)
      .filter((t): t is CustomTemplate => t !== null);
  } catch {
    // JSON rusak / storage tidak bisa dibaca: mulai dari daftar kosong.
    return [];
  }
}

export type SaveCustomTemplateError =
  | 'empty-name'
  | 'empty-transcript'
  | 'limit-reached';

export type SaveCustomTemplateResult =
  | { ok: true; templates: CustomTemplate[] }
  | { ok: false; error: SaveCustomTemplateError; templates: CustomTemplate[] };

/**
 * Simpan template baru dari dialog saat ini. Validasi di sini supaya
 * komponen tinggal memetakan kode error ke pesan i18n.
 */
export function saveCustomTemplate(
  template: CustomTemplate,
  storage: TemplateStorage | undefined = defaultStorage()
): SaveCustomTemplateResult {
  const existing = loadCustomTemplates(storage);
  const cleaned = sanitizeCustomTemplate(template);
  if (!cleaned) {
    // Bedakan nama kosong vs transkrip kosong untuk pesan yang tepat.
    if (typeof template.name !== 'string' || !template.name.trim()) {
      return { ok: false, error: 'empty-name', templates: existing };
    }
    return { ok: false, error: 'empty-transcript', templates: existing };
  }
  if (existing.length >= MAX_CUSTOM_TEMPLATES) {
    return { ok: false, error: 'limit-reached', templates: existing };
  }
  const next = [...existing, cleaned];
  if (storage) {
    try {
      storage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or privacy mode errors — daftar di memori
      // tetap dikembalikan supaya UI konsisten selama sesi ini.
    }
  }
  return { ok: true, templates: next };
}

/** Hapus satu template simpanan berdasarkan id. */
export function deleteCustomTemplate(
  id: string,
  storage: TemplateStorage | undefined = defaultStorage()
): CustomTemplate[] {
  const existing = loadCustomTemplates(storage);
  const next = existing.filter((t) => t.id !== id);
  if (storage) {
    try {
      storage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  }
  return next;
}

/** Bentuk template simpanan dari dialog yang sedang dibuka di editor. */
export function buildCustomTemplateFromWorkspace(params: {
  name: string;
  transcript: string;
  speakers: SpeakerConfig[];
}): CustomTemplate {
  return {
    id: createCustomTemplateId(),
    name: params.name.trim(),
    transcript: params.transcript,
    speakers: fullSpeakers(
      {
        speaker: 'Speaker 1',
        voiceName: params.speakers[0]?.voiceName ?? DEFAULT_SPEAKER_1_VOICE,
        defaultStyle: params.speakers[0]?.defaultStyle ?? '',
      },
      {
        speaker: 'Speaker 2',
        voiceName: params.speakers[1]?.voiceName ?? DEFAULT_SPEAKER_2_VOICE,
        defaultStyle: params.speakers[1]?.defaultStyle ?? '',
      },
      {
        speaker: 'Speaker 3',
        voiceName: params.speakers[2]?.voiceName ?? DEFAULT_SPEAKER_3_VOICE,
        defaultStyle: params.speakers[2]?.defaultStyle ?? '',
      }
    ),
  };
}
