/**
 * Parser/encoder WAV PCM 16-bit, penyambung PCM, dan speed lokal
 * pitch-preserving (WSOLA). Tanpa DOM supaya dapat diuji dengan node:test.
 */

export const SPEED_MIN = 0.75;
export const SPEED_MAX = 1.5;
export const SPEED_STEP = 0.05;
export const SPEED_DEFAULT = 1;

export function normalizeSpeed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return SPEED_DEFAULT;
  const clamped = Math.min(SPEED_MAX, Math.max(SPEED_MIN, value));
  return Math.round(clamped / SPEED_STEP) / 20;
}

export interface ParsedWav {
  audioFormat: number;
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  /** Byte PCM persis dari chunk data (tanpa padding RIFF). */
  pcm: Uint8Array;
}

function fourCc(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

export function parseWav(bytes: Uint8Array): ParsedWav {
  if (bytes.length < 12 || fourCc(bytes, 0) !== 'RIFF' || fourCc(bytes, 8) !== 'WAVE') {
    throw new Error('Audio bukan file WAV RIFF yang valid.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fmt: Omit<ParsedWav, 'pcm'> | null = null;
  let pcm: Uint8Array | null = null;

  // Chunk RIFF dapat memiliki fmt lebih besar, chunk LIST/fact, dan padding
  // satu byte untuk ukuran ganjil; header tidak diasumsikan 44 byte.
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = fourCc(bytes, offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + size;
    if (end > bytes.length) throw new Error(`Chunk WAV ${id} terpotong.`);
    if (id === 'fmt ') {
      if (size < 16) throw new Error('Chunk fmt WAV tidak lengkap.');
      fmt = {
        audioFormat: view.getUint16(start, true),
        channels: view.getUint16(start + 2, true),
        sampleRate: view.getUint32(start + 4, true),
        bitsPerSample: view.getUint16(start + 14, true),
      };
    } else if (id === 'data') {
      pcm = bytes.slice(start, end);
    }
    offset = end + (size % 2);
  }

  if (!fmt || !pcm) throw new Error('WAV tidak memiliki chunk fmt dan data yang lengkap.');
  if (fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16 || fmt.channels < 1 || fmt.sampleRate <= 0) {
    throw new Error(
      `Format WAV tidak didukung (${fmt.audioFormat}, ${fmt.channels} channel, ${fmt.sampleRate} Hz, ${fmt.bitsPerSample}-bit); perlu PCM 16-bit.`
    );
  }
  const frameBytes = fmt.channels * 2;
  if (pcm.length % frameBytes !== 0) throw new Error('Data PCM WAV tidak sejajar dengan frame audio.');
  return { ...fmt, pcm };
}

export function encodeWav(wav: ParsedWav): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(44 + wav.pcm.length);
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  const blockAlign = wav.channels * (wav.bitsPerSample / 8);
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + wav.pcm.length, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, wav.audioFormat, true);
  view.setUint16(22, wav.channels, true);
  view.setUint32(24, wav.sampleRate, true);
  view.setUint32(28, wav.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, wav.bitsPerSample, true);
  writeText(36, 'data');
  view.setUint32(40, wav.pcm.length, true);
  bytes.set(wav.pcm, 44);
  return bytes;
}

function parseCompatibleWavParts(parts: Uint8Array[]): ParsedWav[] {
  const parsed = parts.map(parseWav);
  const first = parsed[0];
  for (const part of parsed.slice(1)) {
    if (
      part.audioFormat !== first.audioFormat ||
      part.channels !== first.channels ||
      part.sampleRate !== first.sampleRate ||
      part.bitsPerSample !== first.bitsPerSample
    ) {
      throw new Error('Format audio antar-bagian tidak sama, jadi tidak aman disambung.');
    }
  }
  return parsed;
}

/** Sambung PCM langsung, tanpa crossfade/jeda tambahan yang dapat memotong kata. */
export function concatWavBytes(parts: Uint8Array[]): Uint8Array {
  if (parts.length === 0) throw new Error('Tidak ada audio untuk disambung.');
  if (parts.length === 1) {
    parseWav(parts[0]);
    return parts[0];
  }
  const parsed = parseCompatibleWavParts(parts);
  const pcm = new Uint8Array(parsed.reduce((sum, part) => sum + part.pcm.length, 0));
  let offset = 0;
  for (const part of parsed) {
    pcm.set(part.pcm, offset);
    offset += part.pcm.length;
  }
  return encodeWav({ ...parsed[0], pcm });
}

/**
 * Ambang "hampir hening" untuk mengukur jeda yang sudah ada di tepi bagian
 * audio: -50 dBFS (sekitar ±104 pada PCM 16-bit). Sengaja lebih rendah
 * daripada ambang trim finishing (-45 dBFS): suara sangat pelan di akhir
 * kata tidak dihitung sebagai hening, jadi jeda antar-turn tidak jadi
 * terlalu sempit. Hening hasil TTS biasanya nyaris nol digital, jadi
 * ambang ini tetap menangkapnya.
 */
export const BOUNDARY_SILENCE_THRESHOLD_DBFS = -50;
const BOUNDARY_SILENCE_THRESHOLD =
  32768 * Math.pow(10, BOUNDARY_SILENCE_THRESHOLD_DBFS / 20);

function frameIsNearSilent(wav: ParsedWav, view: DataView, frame: number): boolean {
  for (let channel = 0; channel < wav.channels; channel++) {
    const sample = view.getInt16((frame * wav.channels + channel) * 2, true);
    if (Math.abs(sample) > BOUNDARY_SILENCE_THRESHOLD) return false;
  }
  return true;
}

/**
 * Jumlah frame hampir-hening berurutan dari satu tepi, berhenti menghitung
 * sesudah `limit` frame — pemanggil hanya perlu tahu apakah hening yang
 * sudah ada mencapai target jeda, bukan panjang persis hening yang panjang.
 */
function edgeSilenceFrames(wav: ParsedWav, edge: 'start' | 'end', limit: number): number {
  if (limit <= 0) return 0;
  const frames = wav.pcm.length / (wav.channels * 2);
  const view = new DataView(wav.pcm.buffer, wav.pcm.byteOffset, wav.pcm.byteLength);
  let count = 0;
  while (count < Math.min(limit, frames)) {
    const frame = edge === 'start' ? count : frames - 1 - count;
    if (!frameIsNearSilent(wav, view, frame)) break;
    count++;
  }
  return count;
}

/**
 * Sambung bagian WAV dengan target hening total per batas.
 *
 * `boundaryTargetMs[i]` adalah target hening di antara `parts[i]` dan
 * `parts[i + 1]` (panjangnya harus tepat `parts.length - 1`); 0 berarti
 * sambung langsung. Untuk target positif, hening yang sudah ada di ekor
 * bagian kiri dan kepala bagian kanan diukur dulu (per-frame, semua channel
 * harus di bawah ambang), lalu hanya kekurangannya yang ditambah sebagai
 * frame nol — jeda tidak pernah digandakan dan tidak ada audio yang
 * dipotong, jadi batas yang sudah punya hening lebih panjang dari target
 * dibiarkan apa adanya. Tambahan dengan sendirinya terkurung di antara 0
 * dan target.
 */
export function concatWavBytesWithBoundarySilence(
  parts: Uint8Array[],
  boundaryTargetMs: ReadonlyArray<number>
): Uint8Array {
  if (parts.length === 0) throw new Error('Tidak ada audio untuk disambung.');
  if (boundaryTargetMs.length !== parts.length - 1) {
    throw new Error('Jumlah target jeda harus tepat satu per batas antar-bagian.');
  }
  for (const target of boundaryTargetMs) {
    if (!Number.isFinite(target) || target < 0) {
      throw new Error('Target jeda antar-bagian tidak valid.');
    }
  }
  if (parts.length === 1) {
    parseWav(parts[0]);
    return parts[0];
  }

  const parsed = parseCompatibleWavParts(parts);
  const first = parsed[0];
  const frameBytes = first.channels * 2;
  const addedFrames = boundaryTargetMs.map((targetMs, index) => {
    const targetFrames = Math.round((targetMs / 1000) * first.sampleRate);
    if (targetFrames <= 0) return 0;
    const existing =
      edgeSilenceFrames(parsed[index], 'end', targetFrames) +
      edgeSilenceFrames(parsed[index + 1], 'start', targetFrames);
    return Math.max(0, targetFrames - existing);
  });

  const pcm = new Uint8Array(
    parsed.reduce((sum, part) => sum + part.pcm.length, 0) +
      addedFrames.reduce((sum, frames) => sum + frames * frameBytes, 0)
  );
  let offset = 0;
  parsed.forEach((part, index) => {
    pcm.set(part.pcm, offset);
    offset += part.pcm.length;
    // Frame tambahan adalah nol; Uint8Array baru sudah nol semua.
    if (index < addedFrames.length) offset += addedFrames[index] * frameBytes;
  });
  return encodeWav({ ...first, pcm });
}

function decodePcm16(pcm: Uint8Array): Float32Array {
  const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  const samples = new Float32Array(pcm.length / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
  return samples;
}

function encodePcm16(samples: Float32Array): Uint8Array {
  const pcm = new Uint8Array(samples.length * 2);
  const view = new DataView(pcm.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, Math.round(clamped * 32767), true);
  }
  return pcm;
}

/**
 * WSOLA (Waveform Similarity Overlap-Add): frame Hann dipindah lebih rapat/
 * renggang, dan posisi input tiap frame digeser sedikit ke gelombang yang
 * paling mirip dengan kelanjutan alami frame sebelumnya. Periode pitch di
 * dalam frame tidak diubah, berbeda dari resampling/playbackRate mentah.
 * Pencarian korelasi dibuat coarse-to-fine agar audio panjang tetap ringan.
 */
function timeStretchWsola(input: Float32Array, channels: number, speed: number): Float32Array {
  const inputFrames = Math.floor(input.length / channels);
  if (inputFrames < 2) return input.slice();
  const outputFrames = Math.max(1, Math.round(inputFrames / speed));
  let frameSize = 1024;
  while (frameSize > 64 && frameSize > inputFrames) frameSize /= 2;
  const synthHop = Math.max(16, Math.floor(frameSize / 4));
  const tolerance = Math.min(192, Math.floor(frameSize / 4));
  const correlationLength = Math.min(256, frameSize - synthHop);
  const window = new Float32Array(frameSize);
  for (let i = 0; i < frameSize; i++) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, frameSize - 1));
  }

  const output = new Float32Array(outputFrames * channels);
  const weights = new Float32Array(outputFrames);
  const sample = (frame: number, channel = 0) =>
    frame >= 0 && frame < inputFrames ? input[frame * channels + channel] : 0;

  const correlation = (candidate: number, reference: number, stride: number) => {
    let dot = 0;
    let candidateEnergy = 0;
    let referenceEnergy = 0;
    for (let i = 0; i < correlationLength; i += stride) {
      // Rata-rata channel untuk keputusan posisi; audio Dialoq normalnya mono.
      let a = 0;
      let b = 0;
      for (let channel = 0; channel < channels; channel++) {
        a += sample(candidate + i, channel);
        b += sample(reference + i, channel);
      }
      dot += a * b;
      candidateEnergy += a * a;
      referenceEnergy += b * b;
    }
    if (candidateEnergy < 1e-10 || referenceEnergy < 1e-10) return -Math.abs(candidateEnergy - referenceEnergy);
    return dot / Math.sqrt(candidateEnergy * referenceEnergy);
  };

  const chooseInput = (nominal: number, previous: number) => {
    const reference = previous + synthHop;
    const low = Math.max(0, Math.round(nominal - tolerance));
    const high = Math.min(Math.max(0, inputFrames - 1), Math.round(nominal + tolerance));
    let best = Math.min(high, Math.max(low, Math.round(nominal)));
    let bestScore = -Infinity;
    for (let candidate = low; candidate <= high; candidate += 4) {
      const score = correlation(candidate, reference, 4);
      if (score > bestScore) { bestScore = score; best = candidate; }
    }
    const refineLow = Math.max(low, best - 3);
    const refineHigh = Math.min(high, best + 3);
    for (let candidate = refineLow; candidate <= refineHigh; candidate++) {
      const score = correlation(candidate, reference, 2);
      if (score > bestScore) { bestScore = score; best = candidate; }
    }
    return best;
  };

  let previousInput = 0;
  for (let outputFrame = 0; outputFrame < outputFrames; outputFrame += synthHop) {
    const nominal = outputFrame * speed;
    const inputFrame = outputFrame === 0 ? 0 : chooseInput(nominal, previousInput);
    previousInput = inputFrame;
    for (let i = 0; i < frameSize && outputFrame + i < outputFrames; i++) {
      const weight = window[i];
      weights[outputFrame + i] += weight;
      for (let channel = 0; channel < channels; channel++) {
        output[(outputFrame + i) * channels + channel] += sample(inputFrame + i, channel) * weight;
      }
    }
  }

  for (let frame = 0; frame < outputFrames; frame++) {
    if (weights[frame] <= 1e-6) continue;
    for (let channel = 0; channel < channels; channel++) {
      output[frame * channels + channel] /= weights[frame];
    }
  }
  return output;
}

/** Terapkan speed global. 1,00x adalah bypass persis (referensi/byte sama). */
export function applySpeedToWav(bytes: Uint8Array, speed: number): Uint8Array {
  const normalized = normalizeSpeed(speed);
  if (normalized === 1) return bytes;
  const wav = parseWav(bytes);
  const stretched = timeStretchWsola(decodePcm16(wav.pcm), wav.channels, normalized);
  return encodeWav({ ...wav, pcm: encodePcm16(stretched) });
}
