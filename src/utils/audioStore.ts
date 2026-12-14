import { normalizeFinishing, type FinishingSettings } from './audioFinishing';

/**
 * Penyimpanan audio lokal di IndexedDB murni, tanpa dependency:
 * riwayat hasil generate dan titik lanjut (resume) chunk yang gagal.
 *
 * Metadata riwayat dan bytes audionya dipisah ke dua store supaya daftar
 * riwayat bisa dibaca tanpa memuat semua audio ke memori. Semua fungsi
 * tidak pernah throw ke pemanggil — IndexedDB tidak ada, ditolak, atau
 * kuotanya habis menghasilkan null/[]/false, karena riwayat dan resume
 * adalah kenyamanan, bukan syarat generate berhasil.
 *
 * API key tidak pernah disimpan di sini.
 */

export interface HistoryMeta {
  id: string;
  projectId: string;
  projectName: string;
  createdAt: number;
  durationSeconds: number;
  speed: number;
  finishing: FinishingSettings;
  turnCount: number;
  sizeBytes: number;
}

export const HISTORY_MAX_ENTRIES = 12;
export const HISTORY_MAX_BYTES = 200 * 1024 * 1024;

export interface ResumeRecord {
  projectId: string;
  fingerprint: string;
  total: number;
  failedIndex: number;
  completed: Array<Uint8Array | null>;
  updatedAt: number;
}

const DB_NAME = 'dialoq-studio';
const DB_VERSION = 1;
const HISTORY_STORE = 'history';
const HISTORY_AUDIO_STORE = 'historyAudio';
const RESUME_STORE = 'resume';

/**
 * Rencana prune murni: id entri terlama yang harus dibuang supaya sesudah
 * entri baru ditambahkan jumlahnya <= HISTORY_MAX_ENTRIES dan totalnya
 * <= HISTORY_MAX_BYTES. Entri baru sendiri tidak pernah ikut dibuang;
 * pemanggil menolak lebih dulu audio tunggal yang melewati batas byte.
 */
export function planHistoryPrune(existing: HistoryMeta[], incomingSize: number): string[] {
  const incoming = Math.max(0, Number.isFinite(incomingSize) ? incomingSize : 0);
  const oldestFirst = [...existing].sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
  );
  let count = oldestFirst.length + 1;
  let bytes =
    oldestFirst.reduce(
      (sum, entry) => sum + Math.max(0, Number.isFinite(entry.sizeBytes) ? entry.sizeBytes : 0),
      0
    ) + incoming;

  const pruned: string[] = [];
  for (const entry of oldestFirst) {
    if (count <= HISTORY_MAX_ENTRIES && bytes <= HISTORY_MAX_BYTES) break;
    pruned.push(entry.id);
    count -= 1;
    bytes -= Math.max(0, Number.isFinite(entry.sizeBytes) ? entry.sizeBytes : 0);
  }
  return pruned;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(HISTORY_STORE)) {
          db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(HISTORY_AUDIO_STORE)) {
          db.createObjectStore(HISTORY_AUDIO_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(RESUME_STORE)) {
          db.createObjectStore(RESUME_STORE, { keyPath: 'projectId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  }).then((db) => {
    // Kegagalan tidak di-cache: percobaan berikutnya boleh membuka lagi.
    if (!db) dbPromise = null;
    return db;
  });
  return dbPromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
  });
}

function createHistoryId(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  return `history-${random}`;
}

/** Bytes hasil structured-clone bisa kembali sebagai Uint8Array/ArrayBuffer. */
function toUint8Array(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeHistoryMeta(raw: unknown): HistoryMeta | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const item = raw as Partial<HistoryMeta>;
  if (typeof item.id !== 'string' || !item.id) return null;
  return {
    id: item.id,
    projectId: typeof item.projectId === 'string' ? item.projectId : '',
    projectName: typeof item.projectName === 'string' ? item.projectName : '',
    createdAt: finiteNumber(item.createdAt),
    durationSeconds: finiteNumber(item.durationSeconds),
    speed: finiteNumber(item.speed, 1),
    finishing: normalizeFinishing(item.finishing),
    turnCount: finiteNumber(item.turnCount),
    sizeBytes: finiteNumber(item.sizeBytes),
  };
}

async function readHistory(db: IDBDatabase): Promise<HistoryMeta[]> {
  const transaction = db.transaction(HISTORY_STORE, 'readonly');
  const raw = await requestResult(transaction.objectStore(HISTORY_STORE).getAll());
  return (Array.isArray(raw) ? raw : [])
    .map(sanitizeHistoryMeta)
    .filter((entry): entry is HistoryMeta => entry !== null)
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
}

export async function listHistory(): Promise<HistoryMeta[]> {
  try {
    const db = await openDb();
    if (!db) return [];
    return await readHistory(db);
  } catch {
    return [];
  }
}

export async function addHistoryEntry(
  input: Omit<HistoryMeta, 'id' | 'sizeBytes'> & { audio: Uint8Array }
): Promise<HistoryMeta | null> {
  try {
    const sizeBytes = input.audio.byteLength;
    if (sizeBytes === 0 || sizeBytes > HISTORY_MAX_BYTES) return null;
    const db = await openDb();
    if (!db) return null;

    const pruned = planHistoryPrune(await readHistory(db), sizeBytes);
    const meta: HistoryMeta = {
      id: createHistoryId(),
      projectId: input.projectId,
      projectName: input.projectName,
      createdAt: input.createdAt,
      durationSeconds: input.durationSeconds,
      speed: input.speed,
      finishing: { ...input.finishing },
      turnCount: input.turnCount,
      sizeBytes,
    };

    const transaction = db.transaction([HISTORY_STORE, HISTORY_AUDIO_STORE], 'readwrite');
    const done = transactionDone(transaction);
    const history = transaction.objectStore(HISTORY_STORE);
    const historyAudio = transaction.objectStore(HISTORY_AUDIO_STORE);
    for (const id of pruned) {
      history.delete(id);
      historyAudio.delete(id);
    }
    history.put(meta);
    // Salinan mandiri: structured-clone aman dan tidak menahan buffer besar
    // milik pemanggil bila audionya berupa view.
    historyAudio.put({ id: meta.id, audio: input.audio.slice() });
    await done;
    return meta;
  } catch {
    return null;
  }
}

export async function getHistoryAudio(id: string): Promise<Uint8Array | null> {
  try {
    const db = await openDb();
    if (!db) return null;
    const transaction = db.transaction(HISTORY_AUDIO_STORE, 'readonly');
    const record = await requestResult(transaction.objectStore(HISTORY_AUDIO_STORE).get(id));
    if (typeof record !== 'object' || record === null) return null;
    return toUint8Array((record as { audio?: unknown }).audio);
  } catch {
    return null;
  }
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  try {
    const db = await openDb();
    if (!db) return;
    const transaction = db.transaction([HISTORY_STORE, HISTORY_AUDIO_STORE], 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(HISTORY_STORE).delete(id);
    transaction.objectStore(HISTORY_AUDIO_STORE).delete(id);
    await done;
  } catch {
    // Riwayat adalah kenyamanan; kegagalan hapus tidak mengganggu pemanggil.
  }
}

export async function saveResume(record: ResumeRecord): Promise<boolean> {
  try {
    const db = await openDb();
    if (!db) return false;
    const transaction = db.transaction(RESUME_STORE, 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(RESUME_STORE).put({
      projectId: record.projectId,
      fingerprint: record.fingerprint,
      total: record.total,
      failedIndex: record.failedIndex,
      completed: record.completed.map((chunk) => (chunk ? chunk.slice() : null)),
      updatedAt: record.updatedAt,
    });
    await done;
    return true;
  } catch {
    return false;
  }
}

export async function loadResume(projectId: string): Promise<ResumeRecord | null> {
  try {
    const db = await openDb();
    if (!db) return null;
    const transaction = db.transaction(RESUME_STORE, 'readonly');
    const raw = await requestResult(transaction.objectStore(RESUME_STORE).get(projectId));
    if (typeof raw !== 'object' || raw === null) return null;
    const item = raw as Partial<ResumeRecord>;
    if (typeof item.projectId !== 'string' || typeof item.fingerprint !== 'string') return null;
    if (!Array.isArray(item.completed)) return null;
    if (
      typeof item.total !== 'number' ||
      !Number.isFinite(item.total) ||
      typeof item.failedIndex !== 'number' ||
      !Number.isFinite(item.failedIndex)
    ) {
      return null;
    }
    return {
      projectId: item.projectId,
      fingerprint: item.fingerprint,
      total: item.total,
      failedIndex: item.failedIndex,
      completed: item.completed.map((chunk) => (chunk === null ? null : toUint8Array(chunk))),
      updatedAt: finiteNumber(item.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function deleteResume(projectId: string): Promise<void> {
  try {
    const db = await openDb();
    if (!db) return;
    const transaction = db.transaction(RESUME_STORE, 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(RESUME_STORE).delete(projectId);
    await done;
  } catch {
    // Sama seperti riwayat: kegagalan tidak mengganggu pemanggil.
  }
}
