# Dialoq Studio

**Studio TTS multi-speaker Gemini yang gratis dan open-source untuk naskah
dialog — di browser, pakai API key kamu sendiri.**

Baca dalam: [English](README.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini-tts)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[Coba langsung → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio adalah studio Text-to-Speech (TTS) multi-speaker di browser,
ditenagai **Gemini 3.8 Flash TTS**. Tulis naskah dialog hingga **3 slot
speaker** dan **15.000 karakter**, pilih voice dari **30 voice bawaan** dan
atur gaya bicara masing-masing speaker, lalu pilih cara audio
gabungannya dibuat: **Hemat** (default, multi-speaker, maksimal 2 speaker,
request lebih sedikit) atau **Konsisten** (tiap turn logis dalam request
single-speaker-nya sendiri, sampai 3 speaker). Setelah itu dengarkan dan
unduh hasilnya sebagai satu file **WAV (24 kHz, 16-bit mono)** atau file WAV
per turn dalam satu **ZIP**.

> **v1.0.0** — satu halaman, tanpa akun, tanpa server sendiri untuk data.
> Ini BYOK (Bring Your Own Key): generate memakai API key dan kuota Gemini
> milikmu sendiri. Key tersimpan di `localStorage` browser,
> dikirim pada tiap request ke Pages Function Dialoq, lalu diteruskan dari
> sana ke Google; key tidak disimpan di server. Proyek, riwayat, dan data
> resume hanya tinggal di browser kamu.

## ✨ Fitur

- **Dua mode generate** — **Hemat** (default) mengelompokkan turn menjadi
  request auto-chunking multi-speaker untuk maksimal 2 speaker dan memakai
  request lebih sedikit; **Konsisten** membuat tiap turn logis secara
  terpisah dengan hanya speaker itu di dalam request, mendukung 3 speaker di
  audio gabungan, dan menampilkan jumlah turn/request terencana sebelum
  generate. Konsisten memakai kuota lebih banyak dan bukan jaminan suara
  yang identik (lihat *Mode generate dan kuota Google* di bawah)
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
- **Resume tahan refresh** — progres generate di kedua mode disimpan di
  IndexedDB per proyek (dikunci fingerprint mode, naskah, voice, dan style),
  jadi naskah yang terputus bisa dilanjutkan dari request yang belum selesai
  meski halaman di-refresh, tanpa membuat ulang bagian tersimpan
- **3 slot speaker** dalam satu dialog, masing-masing dengan voice dan gaya
  bicara sendiri. Audio gabungan mendukung maksimal **2 speaker di Mode
  Hemat** (batas multi-speaker Gemini) dan **3 speaker di Mode Konsisten**;
  baris berurutan dari speaker yang sama bisa digabung jadi satu turn logis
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
- **Auto-chunking sampai 15.000 karakter** — Mode Hemat memecah naskah
  panjang di batas turn atau kalimat menjadi request berurutan sampai sekitar
  3.500 karakter teks ucapan per request. Mode Konsisten menjaga tiap turn
  logis tetap terpisah dan hanya memecah turn yang lebih panjang dari sekitar
  3.500 karakter teks ucapan, jadi jumlah request-nya bisa melebihi jumlah
  turn. Progres ditampilkan, lalu bagian-bagiannya disambung menjadi satu WAV
- **Speed global 0,75x–1,50x** — proses lokal dengan pitch tetap normal untuk
  preview, download gabungan, dan export per turn, tanpa request API tambahan;
  contoh suara speaker tetap normal
- **Batal & timeout** — tiap bagian dibatasi **120 detik** dan generate bisa
  dibatalkan lewat tombol **Batal**
- **Antarmuka Indonesia | English**, bisa diganti di bilah atas
- **Unit test** — parser, API key, proyek, preset, riwayat/resume, mode
  generate, panduan kuota (429), finishing, WAV, generate, dan server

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
5. Di deck audio, pilih **Hemat** atau **Konsisten** dan periksa jumlah
   turn/request terencana, lalu tekan **Generate Audio** → dengarkan di
   player → **Download .WAV**. Toggle speed dan finishing juga ada di deck,
   dan hasil sebelumnya tetap tersedia di **Riwayat**.

## 🎛️ Mode generate dan kuota Google

**Hemat (default).** Turn dikelompokkan lewat auto-chunking menjadi request
multi-speaker sampai sekitar 3.500 karakter teks ucapan. Di mode ini, generate
gabungan bisa memakai maksimal **2 speaker**, karena segitu yang diterima satu request
multi-speaker Gemini, dan mode ini memakai request paling sedikit. Naskah
satu speaker otomatis dikirim dalam mode single-voice.

**Konsisten.** Di dalam request multi-speaker, Gemini kadang bisa menukar atau
mengubah suara di batas antar-speaker internal. Mode Konsisten menghindari
speaker lain masuk ke request sama sekali: tiap turn logis dibuat sebagai
request single-speaker-nya sendiri, dengan hanya speaker itu yang
terkonfigurasi. Baris naskah berurutan dari speaker yang sama bisa lebih dulu
digabung jadi satu turn logis. Cara ini juga memungkinkan **3 speaker di audio
gabungan**. Turn yang lebih panjang dari sekitar 3.500 karakter teks ucapan
dipecah di dalam turn itu, jadi jumlah request bisa lebih banyak daripada
jumlah turn; deck menampilkan jumlah turn dan request terencana yang akurat
sebelum kamu generate.

Request Konsisten berjalan berurutan, dengan **jeda 1 detik** sebelum request
baru berikutnya sesudah satu request baru sukses (bagian yang dipulihkan dari
resume dilewati). Antar-turn, targetnya **280 ms hening total di batas**:
hanya kekurangannya yang ditambah, jadi hening yang sudah ada di audio tidak
digandakan dan tidak dipotong, dan jeda yang sudah lebih panjang dibiarkan apa
adanya. Potongan satu turn panjang disambung langsung. Progres disimpan di
IndexedDB per proyek untuk resume, dan speed serta finishing tetap diproses
lokal tanpa request API tambahan. Mode Konsisten mencegah speaker lain masuk
ke request, tetapi **tidak** menjamin suara yang identik: timbre dan prosodi
masih bisa sedikit beda antar-request.

**Kuota dan 429.** Mode Konsisten bisa membuat request jauh lebih banyak, jadi
kuota bisa habis jauh lebih cepat. Batas request per menit (RPM), request per
hari (RPD), dan token dari Google berbeda-beda menurut proyek dan tier;
Dialoq tidak mengarang batas untuk key kamu. Periksa batasmu di
[Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days).
Panduan yang sama berlaku di Mode Hemat. Saat kena 429, generate berhenti
bersih **tanpa mencoba lagi otomatis** dan menampilkan berapa request (X/Y)
dan turn utuh yang tersimpan di browser ini:

- **Batas per menit:** kalau Google memberi waktu tunggu, aplikasi menampilkan
  hitungan mundur; kalau tidak, tunggu sebentar lalu lanjutkan sekali, jangan
  tekan berulang-ulang.
- **Batas token:** tunggu batasnya pulih, atau persingkat naskah (mengubahnya
  akan membuang bagian tersimpan). Mode Hemat memakai request lebih sedikit
  tetapi tokennya mirip, jadi belum tentu lolos batas ini.
- **Batas harian:** menurut dokumentasi Google, batas request per hari (RPD)
  direset **tengah malam waktu Pasifik**. Pernyataan reset itu untuk request
  per hari, bukan batas token.
- **Batas tidak diketahui:** Google tidak menyebut batas mana yang tercapai;
  periksa [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days)
  daripada mencoba berulang-ulang.

Kalau bagian tersimpan membentuk rangkaian berurutan tanpa lubang dari awal,
kamu bisa mengunduh audio sebagiannya dengan speed dan finishing saat ini,
lalu melanjutkan sisanya nanti. Export per turn juga berhenti saat 429 tanpa
mencoba lagi otomatis; turn yang sudah sukses tetap disimpan dan diunduh dalam
ZIP.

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
git clone https://github.com/kurokichi-dev/dialoq-studio-gemini-tts.git
cd dialoq-studio-gemini-tts
bun install     # atau: npm install
bun run dev     # buka http://localhost:3000
```

Mode dev sudah mem-proxy `/api/generate` ke Cloudflare Pages Function lokal,
jadi generate langsung jalan tanpa deploy.

```bash
bun run build   # production build ke dist/
bun run test    # unit test (parser, API key, proyek, preset, riwayat/resume, mode generate, panduan 429, finishing, WAV, generate, server)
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
  memanggil `gemini-3.8-flash-tts` (v1beta) dengan key pengguna, dalam
  konfigurasi single-speaker atau multi-speaker tergantung request-nya.
  Respons PCM mentah dibungkus menjadi WAV 24 kHz 16-bit mono, dan hanya
  metadata 429 tersanitasi (jenis batas, waktu tunggu, batas yang dilaporkan)
  yang dikembalikan ke client. Key tidak pernah disimpan atau di-log.
- `src/utils/projects.ts` — beberapa proyek lokal, autosave, migrasi workspace
  v0.1.3, dan import/export `.dialoq.json` yang divalidasi.
- `src/utils/audioStore.ts` — riwayat generate IndexedDB (12 entri / 200 MB)
  dan catatan resume per proyek.
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — preset karakter dan
  finishing lokal (normalisasi / potong hening / fade).
- `src/utils/apiKeyUtils.ts` — menyimpan/membaca API key di `localStorage`.
- `src/utils/generateAudio.ts` — satu request generate; pemanggil menerapkan
  timeout 120 detik per bagian dan pembatalan (AbortController).
- `src/utils/generationMode.ts` / `src/utils/rateLimitGuidance.ts` — rencana
  request Hemat/Konsisten, jeda 1 detik Konsisten, target 280 ms hening total
  antar-turn, penyambungan audio sebagian, dan panduan 429.
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — auto-chunking
  berurutan, penyambungan PCM (hanya menambah kekurangan hening di batas),
  dan speed WSOLA lokal.

## ⚠️ Batasan (v1.0.0)

- **Mode Hemat** mendukung maksimal **2 speaker** di audio gabungan (batas
  multi-speaker Gemini). **Mode Konsisten** mendukung **3 speaker** dengan
  membuat tiap turn logis dalam request single-speaker, dan export per turn
  (file bernomor 01.wav, 02.wav, ... dalam satu ZIP) juga mendukung 3. Mode
  Konsisten bukan jaminan suara yang identik: timbre dan prosodi bisa sedikit
  beda antar-request.
- Naskah dibatasi **15.000 karakter**, dan tiap request mencakup sampai sekitar
  3.500 karakter teks ucapan serta dibatasi **120 detik** (per request, bukan
  total naskah). Mode Konsisten membuat minimal satu request per turn logis —
  lebih banyak kalau turn panjang dipecah — jadi periksa jumlah terencana dan
  batas RPM/RPD/token milikmu di
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days);
  batas berbeda-beda menurut proyek dan tier.
- Model tetap `gemini-3.8-flash-tts`; model lain tidak bisa dipilih.
- **Tidak ada rate limit server bawaan** (lihat Deploy di atas). Panduan 429 di
  atas soal kuota Google untuk key kamu, bukan batas dari Dialoq.
- Proyek, riwayat, preset, dan data resume hanya tinggal di browser kamu:
  kalau storage browser dibersihkan (atau ganti browser/perangkat), semuanya
  hilang. Export proyek penting sebagai `.dialoq.json`.

## 🤝 Berkontribusi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md). Singkatnya: fork, buat branch,
jalankan `bun run test` dan `bun run lint` sebelum membuka PR, lalu buka PR
ke `main`.

## 📄 Lisensi

[MIT](LICENSE) © 2026 kurokichi-dev.
