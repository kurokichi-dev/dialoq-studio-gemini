# Dialoq Studio

Baca dalam: [English](README.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[Coba langsung → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio adalah studio Text-to-Speech (TTS) multi-speaker di browser,
ditenagai **Gemini 3.8 Flash TTS**. Tulis dialog hingga **3 slot speaker**
(maksimal **2 speaker per generate gabungan** — batas API Gemini), atur
voice dan gaya bicara masing-masing speaker, generate, lalu dengarkan dan
unduh hasilnya sebagai file **WAV (24 kHz, 16-bit mono)**.

> **v1.0.0** — satu halaman, tanpa akun, tanpa server sendiri untuk data.
> API key milikmu (Bring Your Own Key) tersimpan di `localStorage` browser,
> dikirim pada tiap request ke Pages Function Dialoq, lalu diteruskan dari
> sana ke Google; key tidak disimpan di server. Proyek, riwayat, dan data
> resume hanya tinggal di browser kamu.

## ✨ Fitur

- **UI Ruang Rekaman** — rail pemeran, editor naskah besar, dan deck audio;
  di mobile, bottom nav berpindah antara Naskah | Suara | Audio. Pengguna
  baru disambut onboarding singkat, dan tombol bantuan membukanya lagi kapan
  pun
- **Beberapa proyek lokal** — buat, buka, rename, duplikat, dan hapus proyek,
  semuanya tersimpan otomatis di browser; workspace v0.1.3 kamu dimigrasi
  otomatis jadi proyek pertama. Proyek bisa di-export dan di-import sebagai
  JSON berversi (`.dialoq.json`) **tanpa API key**, dan import divalidasi
  ketat
- **Riwayat generate lokal** (IndexedDB) — **12 hasil terakhir**, total maks
  **200 MB**, yang terlama dibersihkan otomatis; putar, unduh lagi, atau
  hapus kapan pun
- **Preset karakter** — 6 bawaan plus sampai 40 preset buatanmu sendiri
  (nama + voice + style), bisa dipasang ke slot speaker mana pun
- **Finishing audio lokal** — normalisasi peak ke -1 dBFS (gain naik maks
  +12 dB), potong hening awal/akhir secara konservatif, dan fade 10 ms;
  toggle-nya di deck audio, tanpa request API tambahan, berlaku untuk
  preview, download gabungan, dan export per turn
- **Resume tahan refresh** — progres auto-chunking disimpan di IndexedDB per
  proyek (dikunci fingerprint naskah, voice, dan style), jadi naskah panjang
  yang terputus bisa dilanjutkan dari bagian yang belum selesai meski
  halaman di-refresh
- **3 slot speaker** dalam satu dialog, masing-masing dengan voice dan gaya
  bicara sendiri (generate gabungan memakai maksimal **2 speaker** — batas
  API Gemini; baris berurutan dari speaker yang sama digabung otomatis)
- **30 prebuilt voice Gemini**, dikelompokkan menjadi **Perempuan (14)**
  dan **Laki-laki (16)**
- **Vocal tags** — sisipkan `<chuckle>`, `<sigh>`, `<laugh>`, jeda, dan
  lainnya langsung di naskah
- **Style per baris** — gaya bicara bisa di-override per turn di tab
  *Parsed Turns*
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
  WAV
- **Speed global 0,75x–1,50x** — proses lokal dengan pitch tetap normal untuk
  preview, download gabungan, dan export per turn, tanpa request API tambahan;
  contoh suara speaker tetap normal
- **Batal & timeout** — tiap bagian dibatasi **120 detik** dan generate bisa
  dibatalkan lewat tombol **Batal**
- **Antarmuka Indonesia | English**, bisa diganti di bilah atas
- **132 unit test** — parser, API key, proyek, preset, riwayat/resume,
  finishing, WAV, generate, dan server

## 🚀 Cara pakai

1. Ambil Gemini API key gratis di [Google AI Studio](https://aistudio.google.com/apikey).
2. Tempel key di bilah atas halaman. Baru pertama kali? Onboarding akan
   memandu, dan tombol bantuan membukanya lagi.
3. Buat atau buka proyek, lalu tulis dialog di editor:

   ```
   Speaker 1: Nek, kopinya pahit banget! <short pause> Gula arennya mana?
   Speaker 2: <chuckle> Sudah Nenek bilang, tubruk saja paling benar.
   Speaker 1: Kalau gitu Nenek aja yang bikin. <laugh>
   ```

4. Di rail pemeran, atur prebuilt voice + style tiap speaker (atau pasang
   preset karakter), atau style per baris di tab **Parsed Turns**. Vocal tags
   yang didukung: `<short pause>`, `<long pause>`, `<chuckle>`, `<sigh>`,
   `<gasp>`, `<laugh>`, `<breath>`, `|mhm|`, `|yeah|`.
5. Tekan **Generate Audio** di deck audio → dengarkan di player →
   **Download .WAV**. Toggle speed dan finishing juga ada di deck, dan hasil
   sebelumnya tetap tersedia di **Riwayat**.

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
bun run test    # 132 unit test (parser, API key, proyek, preset, riwayat/resume, finishing, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## ☁️ Deploy (Cloudflare Pages)

1. Hubungkan repo ini ke Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. Tidak ada environment variable yang wajib — tiap pengguna memasukkan API
   key sendiri di halaman (BYOK). Folder `functions/api/` otomatis menjadi
   Pages Function untuk endpoint `/api/generate`.

Endpoint hanya menerima POST, wajib JSON, body dibatasi 256 KiB, header
`Origin` lintas-situs ditolak, voice dan jumlah karakter divalidasi, dan
error dikembalikan tersanitasi dalam bahasa Indonesia/Inggris. Endpoint ini
**tidak punya rate limit server bawaan**: kalau kamu deploy publik, tambahkan
rate limiting Cloudflare di depannya (WAF rate limiting rule butuh zona/domain
sendiri, atau pakai binding KV / rate-limiting).

## ⚙️ Cara kerja (singkat)

- `src/utils/transcriptParser.ts` — memecah naskah menjadi turn per speaker,
  mempertahankan vocal tags, dan membangun payload `speechConfig` Gemini.
- `functions/api/generate.ts` — Pages Function: memvalidasi request (metode,
  origin, ukuran body, voice, jumlah karakter) dan membersihkan turn, lalu
  memanggil `gemini-3.8-flash-tts` (v1beta, `multiSpeakerVoiceConfig`) dengan
  key pengguna. Respons PCM mentah dibungkus menjadi WAV 24 kHz 16-bit mono.
  Key tidak pernah disimpan atau di-log.
- `src/utils/projects.ts` — beberapa proyek lokal, autosave, migrasi workspace
  v0.1.3, dan import/export `.dialoq.json` yang divalidasi.
- `src/utils/audioStore.ts` — riwayat generate IndexedDB (12 entri / 200 MB)
  dan catatan resume per proyek.
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — preset karakter dan
  finishing lokal (normalisasi / potong hening / fade).
- `src/utils/apiKeyUtils.ts` — menyimpan/membaca API key di `localStorage`.
- `src/utils/generateAudio.ts` — satu request generate; pemanggil menerapkan
  timeout 120 detik per bagian dan pembatalan (AbortController).
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — auto-chunking
  berurutan, penyambungan PCM, dan speed WSOLA lokal.

## ⚠️ Batasan (v1.0.0)

- Generate gabungan mendukung maksimal **2 speaker** (batas API Gemini).
  Naskah satu speaker di-generate otomatis dalam mode single-voice; naskah
  3 speaker tetap bisa memakai export per turn (file bernomor 01.wav,
  02.wav, ... dalam satu ZIP).
- Naskah dibatasi **15.000 karakter**. Naskah panjang memakai beberapa
  request Gemini berurutan sampai sekitar 3.500 karakter teks ucapan per
  request — jadi kuota request API yang terpakai juga lebih banyak — dan tiap
  bagian dibatasi **120 detik** (per bagian, bukan total naskah).
- Model tetap `gemini-3.8-flash-tts`; model lain tidak bisa dipilih.
- **Tidak ada rate limit server bawaan** (lihat Deploy di atas).
- Proyek, riwayat, preset, dan data resume hanya tinggal di browser kamu:
  kalau storage browser dibersihkan (atau ganti browser/perangkat), semuanya
  hilang. Export proyek penting sebagai `.dialoq.json`.

## 🤝 Berkontribusi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md). Singkatnya: fork, buat branch,
jalankan `bun run test` dan `bun run lint` sebelum membuka PR, lalu buka PR
ke `main`.

## 📄 Lisensi

[MIT](LICENSE) © 2026 kurokichi-dev.
