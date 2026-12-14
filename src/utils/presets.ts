import { PREBUILT_VOICES } from './transcriptParser';

/**
 * Preset karakter: paket voice + style siap pakai untuk satu speaker.
 *
 * Preset bawaan namanya mengikuti locale aktif; style-nya tetap bahasa
 * Inggris karena memang itu yang dikirim sebagai arahan ke Gemini (pola
 * yang sama seperti style default speaker). Voice bawaan dipilih dari
 * katalog PREBUILT_VOICES mengikuti tone resminya — preset hanya arahan
 * gaya, bukan janji kemampuan di luar yang model lakukan.
 *
 * Preset simpanan pengguna di localStorage, pola storage sama seperti
 * dialogTemplates: bisa di-inject untuk test, kegagalan ditelan.
 */

export interface CharacterPreset {
  id: string;
  name: string;
  voiceName: string;
  style: string;
  builtin?: boolean;
}

export const PRESETS_STORAGE_KEY = 'dialoq_presets_v1';

/** Batas preset simpanan — cukup untuk koleksi pribadi tanpa membengkak. */
export const MAX_CUSTOM_PRESETS = 40;

const PRESET_NAME_MAX_CHARS = 80;
const PRESET_STYLE_MAX_CHARS = 500;

type PresetsStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): PresetsStorage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

const BUILTIN_PRESETS: Array<{
  id: string;
  name: Record<'id' | 'en', string>;
  voiceName: string;
  style: string;
}> = [
  {
    id: 'builtin-preset-narrator',
    name: { id: 'Narator Hangat', en: 'Warm Narrator' },
    voiceName: 'Sulafat',
    style: 'warm, clear narrator with a steady, friendly pace',
  },
  {
    id: 'builtin-preset-storyteller',
    name: { id: 'Pendongeng Ceria', en: 'Cheerful Storyteller' },
    voiceName: 'Puck',
    style: 'casual, witty young storyteller, upbeat and expressive',
  },
  {
    id: 'builtin-preset-grandmother',
    name: { id: 'Nenek Tenang', en: 'Calm Grandmother' },
    voiceName: 'Gacrux',
    style: 'calm, deadpan elderly grandmother with dry humor',
  },
  {
    id: 'builtin-preset-father',
    name: { id: 'Ayah Tegas', en: 'Firm Father' },
    voiceName: 'Orus',
    style: 'calm, firm middle-aged father figure, measured and serious',
  },
  {
    id: 'builtin-preset-news-anchor',
    name: { id: 'Pembawa Berita', en: 'News Anchor' },
    voiceName: 'Charon',
    style: 'clear, professional news anchor with an even, informative delivery',
  },
  {
    id: 'builtin-preset-antagonist',
    name: { id: 'Tokoh Antagonis', en: 'Gravelly Antagonist' },
    voiceName: 'Algenib',
    style: 'gravelly, menacing antagonist who speaks slowly and deliberately',
  },
];

export function getBuiltinPresets(locale: 'id' | 'en'): CharacterPreset[] {
  return BUILTIN_PRESETS.map((preset) => ({
    id: preset.id,
    name: preset.name[locale],
    voiceName: preset.voiceName,
    style: preset.style,
    builtin: true,
  }));
}

export function createPreset(name: string, voiceName: string, style: string): CharacterPreset {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return {
    id: `preset-${random}`,
    name: name.trim(),
    voiceName,
    style: style.trim(),
  };
}

/**
 * Sanitasi satu preset simpanan; entri rusak dibuang (null). Voice yang
 * tidak ada di katalog ikut dibuang — voice adalah inti preset, jadi
 * menggantinya diam-diam dengan voice lain akan menyesatkan.
 */
function sanitizeCustomPreset(raw: unknown): CharacterPreset | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const item = raw as Partial<CharacterPreset>;
  if (typeof item.id !== 'string' || !item.id.trim()) return null;
  if (typeof item.name !== 'string' || !item.name.trim()) return null;
  if (item.name.trim().length > PRESET_NAME_MAX_CHARS) return null;
  if (!PREBUILT_VOICES.some((voice) => voice.name === item.voiceName)) return null;
  if (typeof item.style !== 'string' || item.style.length > PRESET_STYLE_MAX_CHARS) return null;
  return {
    id: item.id.trim(),
    name: item.name.trim(),
    voiceName: item.voiceName as string,
    style: item.style,
  };
}

function sanitizeCustomPresets(raw: unknown): CharacterPreset[] {
  if (!Array.isArray(raw)) return [];
  const presets: CharacterPreset[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const preset = sanitizeCustomPreset(entry);
    if (!preset || seen.has(preset.id)) continue;
    seen.add(preset.id);
    presets.push(preset);
    if (presets.length >= MAX_CUSTOM_PRESETS) break;
  }
  return presets;
}

export function loadCustomPresets(
  storage: PresetsStorage | undefined = defaultStorage()
): CharacterPreset[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCustomPresets(JSON.parse(raw));
  } catch {
    // JSON rusak / storage tidak bisa dibaca: mulai dari daftar kosong.
    return [];
  }
}

export function saveCustomPresets(
  presets: CharacterPreset[],
  storage: PresetsStorage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    // Yang ditulis selalu hasil sanitasi + batas, dan tanpa flag builtin:
    // preset bawaan tidak pernah ikut tersimpan sebagai simpanan pengguna.
    const custom = sanitizeCustomPresets(presets.filter((preset) => !preset.builtin));
    storage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(custom));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}
