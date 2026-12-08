export const GEMINI_API_KEY_STORAGE_KEY = 'dialoq_gemini_api_key';

export function loadStoredApiKey(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined
): string {
  if (!storage) return '';
  try {
    return storage.getItem(GEMINI_API_KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveStoredApiKey(
  key: string,
  storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined
): void {
  if (!storage) return;
  try {
    const trimmed = key.trim();
    if (trimmed) {
      storage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    } else {
      storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function clearStoredApiKey(
  storage: Pick<Storage, 'removeItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined
): void {
  if (!storage) return;
  try {
    storage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isInvalidApiKeyError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string; code?: string | number };
  const status = typeof errObj?.status === 'number' ? errObj.status : undefined;
  const message = typeof errObj?.message === 'string' ? errObj.message : '';

  if (status === 401 || status === 403) {
    return true;
  }

  return /API_KEY_INVALID|API key not valid|invalid api key|UNAUTHENTICATED|PERMISSION_DENIED/i.test(
    message
  );
}
