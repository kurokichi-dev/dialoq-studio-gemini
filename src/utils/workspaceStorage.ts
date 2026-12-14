/**
 * Autosave workspace (naskah + pengaturan speaker) ke localStorage.
 * Polanya sama seperti apiKeyUtils: storage bisa di-inject untuk test,
 * dan semua kegagalan storage ditelan diam-diam (privacy mode / kuota).
 *
 * Sengaja TIDAK menyimpan customStyles per-turn: id turn (`${index}:${speaker}`)
 * berubah saat urutan naskah diedit, jadi style tersimpan bisa nempel ke
 * baris yang salah saat dipulihkan.
 */

export const WORKSPACE_STORAGE_KEY = 'dialoq_workspace_v1';

export interface StoredWorkspace {
  transcript: string;
  speaker1Voice: string;
  speaker2Voice: string;
  speaker3Voice: string;
  speaker1Style: string;
  speaker2Style: string;
  speaker3Style: string;
  /** Speed global; opsional agar workspace lama tetap dapat dibaca. */
  speed?: number;
}

type WorkspaceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): WorkspaceStorage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

export function loadStoredWorkspace(
  storage: WorkspaceStorage | undefined = defaultStorage()
): StoredWorkspace | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    const workspace: StoredWorkspace = {
      transcript: typeof parsed.transcript === 'string' ? parsed.transcript : '',
      speaker1Voice:
        typeof parsed.speaker1Voice === 'string' ? parsed.speaker1Voice : '',
      speaker2Voice:
        typeof parsed.speaker2Voice === 'string' ? parsed.speaker2Voice : '',
      speaker3Voice:
        typeof parsed.speaker3Voice === 'string' ? parsed.speaker3Voice : '',
      speaker1Style:
        typeof parsed.speaker1Style === 'string' ? parsed.speaker1Style : '',
      speaker2Style:
        typeof parsed.speaker2Style === 'string' ? parsed.speaker2Style : '',
      speaker3Style:
        typeof parsed.speaker3Style === 'string' ? parsed.speaker3Style : '',
    };
    if (typeof parsed.speed === 'number' && Number.isFinite(parsed.speed)) {
      workspace.speed = parsed.speed;
    }
    return workspace;
  } catch {
    // JSON rusak / storage tidak bisa dibaca: mulai dari kondisi awal.
    return null;
  }
}

export function saveStoredWorkspace(
  workspace: StoredWorkspace,
  storage: WorkspaceStorage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function clearStoredWorkspace(
  storage: WorkspaceStorage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
