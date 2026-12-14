import { encodeWav, parseWav } from './wavAudio';

/**
 * Sentuhan akhir audio lokal (normalize / trim hening / fade) di atas WAV
 * PCM 16-bit dari wavAudio. Tanpa DOM supaya dapat diuji dengan node:test.
 *
 * Batas-batasnya sengaja konservatif: tujuannya merapikan hasil generate,
 * bukan mengubah karakter suara. Semua operasi bekerja per-frame (semua
 * channel bersama) supaya audio stereo tidak bergeser.
 */

export interface FinishingSettings {
  normalize: boolean;
  trimSilence: boolean;
  fade: boolean;
}

export const DEFAULT_FINISHING: FinishingSettings = {
  normalize: true,
  trimSilence: true,
  fade: true,
};

/** Target peak normalisasi: sekitar -1 dBFS, menyisakan headroom. */
const NORMALIZE_TARGET = Math.pow(10, -1 / 20);
/** Gain naik maksimum +12 dB — audio yang sangat pelan tidak diledakkan. */
const NORMALIZE_MAX_GAIN = Math.pow(10, 12 / 20);
/** Ambang hening -45 dBFS: di bawah ini dianggap senyap, bukan kata pelan. */
const SILENCE_THRESHOLD = Math.pow(10, -45 / 20);
/** Sisa padding yang dipertahankan di kedua ujung sesudah trim. */
const TRIM_PADDING_SECONDS = 0.08;
/** Panjang fade in/out halus di kedua ujung. */
const FADE_SECONDS = 0.01;

/** Nilai asing (storage lama/rusak) jatuh ke default per-field. */
export function normalizeFinishing(value: unknown): FinishingSettings {
  const raw =
    typeof value === 'object' && value !== null
      ? (value as Partial<FinishingSettings>)
      : {};
  return {
    normalize:
      typeof raw.normalize === 'boolean' ? raw.normalize : DEFAULT_FINISHING.normalize,
    trimSilence:
      typeof raw.trimSilence === 'boolean'
        ? raw.trimSilence
        : DEFAULT_FINISHING.trimSilence,
    fade: typeof raw.fade === 'boolean' ? raw.fade : DEFAULT_FINISHING.fade,
  };
}

function decodePcm16(pcm: Uint8Array): Float64Array {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const samples = new Float64Array(pcm.length / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
  return samples;
}

function encodePcm16(samples: Float64Array): Uint8Array {
  const pcm = new Uint8Array(samples.length * 2);
  const view = new DataView(pcm.buffer);
  for (let i = 0; i < samples.length; i++) {
    // Clamp terakhir sebagai jaring pengaman; gain normalisasi sendiri
    // sudah dibatasi supaya tidak pernah melewati target -1 dBFS.
    const clamped = Math.min(32767, Math.max(-32768, Math.round(samples[i] * 32768)));
    view.setInt16(i * 2, clamped, true);
  }
  return pcm;
}

/**
 * Terapkan sentuhan akhir ke WAV. Urutan: trim hening dulu (supaya peak
 * dihitung dari isi yang tersisa), lalu normalisasi, lalu fade.
 *
 * - Semua opsi mati: bytes dikembalikan apa adanya (bypass persis).
 * - Audio yang tidak bisa di-parse juga dikembalikan apa adanya — finishing
 *   tidak boleh menggagalkan hasil generate yang sebenarnya sudah jadi.
 * - Audio full-silence tidak pernah jadi kosong dan tidak diledakkan.
 */
export function applyFinishingToWav(
  bytes: Uint8Array,
  settings: FinishingSettings
): Uint8Array {
  if (!settings.normalize && !settings.trimSilence && !settings.fade) return bytes;

  let wav;
  try {
    wav = parseWav(bytes);
  } catch {
    return bytes;
  }

  const { channels, sampleRate } = wav;
  let samples = decodePcm16(wav.pcm);
  let frames = samples.length / channels;
  if (frames === 0) return bytes;

  if (settings.trimSilence) {
    let first = -1;
    let last = -1;
    for (let frame = 0; frame < frames; frame++) {
      let loud = false;
      for (let channel = 0; channel < channels; channel++) {
        if (Math.abs(samples[frame * channels + channel]) > SILENCE_THRESHOLD) {
          loud = true;
          break;
        }
      }
      if (loud) {
        if (first === -1) first = frame;
        last = frame;
      }
    }
    // Full-silence: biarkan utuh, jangan sampai jadi file kosong.
    if (first !== -1) {
      const padding = Math.round(TRIM_PADDING_SECONDS * sampleRate);
      const start = Math.max(0, first - padding);
      const end = Math.min(frames, last + 1 + padding);
      samples = samples.slice(start * channels, end * channels);
      frames = end - start;
    }
  }

  if (settings.normalize) {
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    if (peak > 0) {
      // Naik paling banyak +12 dB; turun seperlunya bila peak di atas
      // target. Gain tidak pernah mendorong peak melewati -1 dBFS,
      // jadi tidak ada clipping.
      const gain = Math.min(NORMALIZE_TARGET / peak, NORMALIZE_MAX_GAIN);
      if (gain !== 1) {
        for (let i = 0; i < samples.length; i++) samples[i] *= gain;
      }
    }
  }

  if (settings.fade) {
    // Fade tidak pernah menelan seluruh audio: untuk klip sangat pendek
    // panjangnya menyusut dan minimal satu frame tengah tetap utuh.
    const fadeFrames = Math.min(
      Math.round(FADE_SECONDS * sampleRate),
      Math.floor((frames - 1) / 2)
    );
    if (fadeFrames > 0) {
      for (let i = 0; i < fadeFrames; i++) {
        // Kurva raised-cosine: mulai/berakhir landai, bukan linear kasar.
        const gain = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeFrames);
        for (let channel = 0; channel < channels; channel++) {
          samples[i * channels + channel] *= gain;
          samples[(frames - 1 - i) * channels + channel] *= gain;
        }
      }
    }
  }

  return encodeWav({ ...wav, pcm: encodePcm16(samples) });
}

/** Durasi WAV dalam detik; 0 bila bytes tidak bisa di-parse. */
export function wavDurationSeconds(bytes: Uint8Array): number {
  try {
    const wav = parseWav(bytes);
    return wav.pcm.length / (wav.channels * 2 * wav.sampleRate);
  } catch {
    return 0;
  }
}
