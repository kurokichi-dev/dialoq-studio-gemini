# Dialoq Studio

Baca dalam: [English](README.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-0.1.3%20Beta-blue)](https://dialoq-studio.pages.dev)

**[Coba langsung → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio adalah studio Text-to-Speech (TTS) multi-speaker di browser,
ditenagai **Gemini 3.8 Flash TTS**. Tulis dialog hingga **3 slot speaker**
(maksimal **2 speaker per generate** — batas API Gemini), atur
voice dan gaya bicara masing-masing speaker, generate, lalu dengarkan dan
unduh hasilnya sebagai file **WAV (24 kHz, 16-bit mono)**.

> **Beta v0.1.3** — satu halaman, tanpa akun, tanpa server sendiri untuk data.
> API key milikmu (Bring Your Own Key) hanya tersimpan di `localStorage`
> browser dan dikirim langsung ke Google — tidak pernah disimpan di server.

## ✨ Fitur

- **3 slot speaker** dalam satu dialog, masing-masing dengan voice dan gaya
  bicara sendiri (satu generate memakai maksimal **2 speaker** — batas API
  Gemini; baris berurutan dari speaker yang sama digabung otomatis)
- **30 prebuilt voice Gemini**, dikelompokkan menjadi **Perempuan (14)**
  dan **Laki-laki (16)**
- **Vocal tags** — sisipkan `<chuckle>`, `<sigh>`, `<laugh>`, jeda, dan
  lainnya langsung di naskah
- **Style per baris** — gaya bicara bisa di-override per turn di tab
  *Parsed Turns*
- **Autosave** — naskah dan pengaturan speaker tersimpan otomatis di
  browser, aman dari refresh halaman yang tidak sengaja
- **Voice preview per speaker** — dengarkan contoh singkat voice terpilih
  sebelum generate
- **Template dialog** — 4 template bawaan, plus sampai 20 template yang kamu
  simpan sendiri di browser
- **Player + Download .WAV** — dengarkan audio hasil generate, lalu unduh
  sebagai satu file gabungan, atau pakai **export per turn** untuk file
  bernomor (01.wav, 02.wav, ...) dalam satu ZIP — export per turn juga bisa
  untuk 3 speaker
- **Auto-chunking sampai 15.000 karakter** — naskah panjang dipecah di batas
  turn atau kalimat menjadi request berurutan sampai sekitar 3.500 karakter
  teks ucapan per request, dibuat dengan progres, lalu disambung menjadi satu
  WAV; setelah kegagalan atau pembatalan, generate dapat dilanjutkan dari
  bagian yang belum selesai tanpa mengulang bagian yang sudah jadi
- **Speed global 0,75x–1,50x** — proses lokal dengan pitch tetap normal untuk
  preview, download gabungan, dan export per turn, tanpa request API tambahan;
  contoh suara speaker tetap normal
- **Batal & timeout** — tiap bagian dibatasi **120 detik** dan generate bisa
  dibatalkan lewat tombol **Batal**
- **87 unit test** — parser, API key, workspace, WAV, generate, dan server

## 🚀 Cara pakai

1. Ambil Gemini API key gratis di [Google AI Studio](https://aistudio.google.com/apikey).
2. Tempel key di bilah atas halaman.
3. Tulis dialog dengan format berikut:

   ```
   Speaker 1: Nek, kopinya pahit banget! <short pause> Gula arennya mana?
   Speaker 2: <chuckle> Sudah Nenek bilang, tubruk saja paling benar.
   Speaker 1: Kalau gitu Nenek aja yang bikin. <laugh>
   ```

4. Atur prebuilt voice + style tiap speaker, atau style per baris di tab
   **Parsed Turns**. Vocal tags yang didukung: `<short pause>`,
   `<long pause>`, `<chuckle>`, `<sigh>`, `<gasp>`, `<laugh>`, `<breath>`,
   `|mhm|`, `|yeah|`.
5. Tekan **Generate Audio** → dengarkan di player → **Download .WAV**.

## 🎙️ Daftar voice

30 prebuilt voice Gemini, dikelompokkan sesuai kategori di dokumentasi
Gemini. Default: Speaker 1 = **Puck**, Speaker 2 = **Leda**,
Speaker 3 = **Charon**.

**Perempuan (14):** Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina,
Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat.

**Laki-laki (16):** Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel,
Algieba, Algenib, Rasalgethi, Alnilam, Schedar, Achird, Zubenelgenubi,
Sadachbia, Sadaltager.

## 💻 Menjalankan lokal

```bash
bun install     # atau: npm install
bun run dev     # buka http://localhost:3000
```

Mode dev sudah mem-proxy `/api/generate` ke Cloudflare Pages Function lokal,
jadi generate langsung jalan tanpa deploy.

```bash
bun run build   # production build ke dist/
bun test        # 87 unit test (parser, API key, workspace, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## ☁️ Deploy (Cloudflare Pages)

1. Hubungkan repo ini ke Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. Tidak ada environment variable yang wajib — tiap pengguna memasukkan API
   key sendiri di halaman (BYOK). Folder `functions/api/` otomatis menjadi
   Pages Function untuk endpoint `/api/generate`.

## ⚙️ Cara kerja (singkat)

- `src/utils/transcriptParser.ts` — memecah naskah menjadi turn per speaker,
  mempertahankan vocal tags, dan membangun payload `speechConfig` Gemini.
- `functions/api/generate.ts` — Pages Function: memvalidasi key + memvalidasi
  voice + membersihkan turn, lalu memanggil `gemini-3.8-flash-tts` (v1beta,
  `multiSpeakerVoiceConfig`). Respons PCM mentah dibungkus menjadi WAV 24 kHz
  16-bit mono.
- `src/utils/workspaceStorage.ts` — autosave naskah + pengaturan speaker.
- `src/utils/apiKeyUtils.ts` — menyimpan/membaca API key di `localStorage`.
- `src/utils/generateAudio.ts` — satu request generate; pemanggil menerapkan
  timeout 120 detik per bagian dan pembatalan (AbortController).
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — auto-chunking
  berurutan, penyambungan PCM, dan speed WSOLA lokal.

## ⚠️ Batasan (Beta v0.1.3)

- Audio bisa diunduh sebagai satu file gabungan untuk seluruh dialog, atau per turn sebagai file bernomor (01.wav, 02.wav, ...) yang dibungkus satu ZIP.
- Generate gabungan mendukung maksimal **2 speaker** (batas API Gemini).
  Naskah satu speaker di-generate otomatis dalam mode single-voice; naskah
  3 speaker tetap bisa memakai export per turn.
- Naskah dibatasi **15.000 karakter**. Naskah panjang memakai beberapa
  request berurutan sampai sekitar 3.500 karakter teks ucapan per request —
  jadi kuota request API yang terpakai juga lebih banyak — dan tiap bagian
  dibatasi **120 detik** (per bagian, bukan total naskah).
- Model di-hardcode ke `gemini-3.8-flash-tts`; belum bisa memilih model lain.
- Endpoint `/api/generate` tanpa rate limit; jangan deploy publik tanpa
  proteksi tambahan kalau key-nya key bersama.

## 🤝 Berkontribusi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md). Singkatnya: fork, buat branch,
jalankan `bun test` dan `tsc --noEmit` sebelum membuka PR, lalu buka PR
ke `main`.

## 📄 Lisensi

[MIT](LICENSE) © 2026 kurokichi-dev.
