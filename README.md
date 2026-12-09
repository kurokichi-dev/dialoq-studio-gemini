# Dialoq Studio

Multi-speaker Text-to-Speech studio di browser, ditenagai **Gemini 3.8 Flash TTS**.
Tulis dialog dua pembicara, atur voice + gaya bicara masing-masing, generate,
lalu dengarkan dan unduh hasilnya sebagai file **WAV (24 kHz, 16-bit)**.

> **Beta v0.1** — satu halaman, tanpa akun, tanpa server sendiri untuk data.
> API key milikmu (Bring Your Own Key) hanya tersimpan di `localStorage`
> browser dan dikirim langsung ke Google — tidak pernah disimpan di server.

## Cara pakai

1. Ambil Gemini API key gratis di [Google AI Studio](https://aistudio.google.com/apikey).
2. Tempel key di bilah atas halaman.
3. Tulis dialog dengan format:
   ```
   Speaker 1: Nek, kopinya pahit banget! <short pause> Gula arennya mana?
   Speaker 2: <chuckle> Sudah Nenek bilang, tubruk saja paling benar.
   ```
4. Atur prebuilt voice + style tiap speaker, atau style per baris di tab
   **Parsed Turns**. Vocal tags yang didukung: `<short pause>`,
   `<long pause>`, `<chuckle>`, `<sigh>`, `<gasp>`, `<laugh>`, `<breath>`,
   `|mhm|`, `|yeah|`.
5. Tekan **Generate Audio** → dengarkan di player → **Download .WAV**.

Naskah + pengaturan speaker **tersimpan otomatis** di browser, jadi aman
dari refresh halaman yang tidak sengaja.

## Menjalankan lokal

```bash
bun install     # atau: npm install
bun run dev     # buka http://localhost:3000
```

Mode dev sudah mem-proxy `/api/generate` ke Cloudflare Pages Function lokal,
jadi generate langsung jalan tanpa deploy.

```bash
bun run build   # build produksi ke dist/
bun test        # 32 unit test (parser, API key, workspace, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## Deploy (Cloudflare Pages)

1. Hubungkan repo ini ke Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. Tidak ada environment variable yang wajib — API key diisi tiap pengguna
   di halaman (BYOK). Folder `functions/api/` otomatis menjadi Pages Function
   untuk endpoint `/api/generate`.

## Cara kerja (singkat)

- `src/utils/transcriptParser.ts` — memecah naskah jadi turns per speaker,
  mempertahankan vocal tags, dan membangun payload `speechConfig` Gemini.
- `functions/api/generate.ts` — Pages Function: validasi key + sanitasi turn,
  lalu memanggil `gemini-3.8-flash-tts` (v1beta, `multiSpeakerVoiceConfig`).
  Respons PCM mentah dibungkus jadi WAV 24 kHz 16-bit mono.
- `src/utils/workspaceStorage.ts` — autosave naskah + pengaturan speaker.
- `src/utils/apiKeyUtils.ts` — simpan/baca API key di `localStorage`.

## Batasan (Beta v0.1)

- **3 speaker** (Speaker 1, 2 & 3) dengan katalog **30 prebuilt voice**
  Gemini yang dikelompokkan Perempuan / Laki-laki; satu file audio
  gabungan untuk seluruh dialog — belum ada export per-turn.
- Naskah dibatasi **5.000 karakter** — di atas batas, generate ditolak
  dengan pesan jelas (teks tidak dipotong otomatis). Request generate
  dibatasi **120 detik** dan bisa dibatalkan lewat tombol **Batal**.
- Model hardcode `gemini-3.8-flash-tts`; belum ada pilihan model lain.
- Endpoint `/api/generate` tanpa rate limit; jangan deploy publik tanpa
  proteksi tambahan kalau key-nya key bersama.
