/**
 * Converts a base64-encoded string into raw bytes.
 * Return type ditulis eksplisit `Uint8Array<ArrayBuffer>` supaya hasilnya
 * bisa dipakai sebagai BlobPart (TypeScript 7 mengetatkan generic
 * Uint8Array menjadi ArrayBufferLike bila tidak dianotasi).
 */
export function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Converts a base64-encoded audio string into a browser Blob.
 */
export function base64ToAudioBlob(base64: string, mimeType = 'audio/wav'): Blob {
  return new Blob([base64ToUint8Array(base64)], { type: mimeType });
}

/**
 * Formats seconds into mm:ss with zero padding.
 */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
