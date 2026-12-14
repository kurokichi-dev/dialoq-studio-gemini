# Dialoq Studio

Read in: [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-0.1.3%20Beta-blue)](https://dialoq-studio.pages.dev)

**[Try it live → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio is a multi-speaker Text-to-Speech (TTS) studio in the browser,
powered by **Gemini 3.8 Flash TTS**. Write a dialogue with up to **3 speaker
slots** (any **2 speakers per generate** — a Gemini API limit), set each
speaker's voice and speaking style, generate, then listen and download
the result as a **WAV file (24 kHz, 16-bit mono)**.

> **Beta v0.1.3** — a single page, no account, no server of its own for data.
> Your API key (Bring Your Own Key) is only stored in the browser's
> `localStorage` and sent directly to Google — it is never stored on a server.

## ✨ Features

- **3 speaker slots** in one dialogue, each with its own voice and style
  (a single generate uses at most **2 speakers** — the Gemini API limit;
  lines from the same speaker in a row are merged automatically)
- **30 Gemini prebuilt voices**, grouped into **Female (14)** and **Male (16)**
- **Vocal tags** — insert `<chuckle>`, `<sigh>`, `<laugh>`, pauses, and more
  directly in the script
- **Per-line style** — speaking style can be overridden per turn in the
  *Parsed Turns* tab
- **Autosave** — the script and speaker settings are saved automatically in
  the browser, safe from accidental page refreshes
- **Voice preview per speaker** — hear a short sample of the selected voice
  before generating
- **Dialogue templates** — 4 built-in templates, plus up to 20 templates you
  save yourself in the browser
- **Player + Download .WAV** — listen to the generated audio, then download it
  as one combined file, or use **per-turn export** for numbered files
  (01.wav, 02.wav, ...) in one ZIP — per-turn export also works with 3 speakers
- **Auto-chunking up to 15,000 characters** — long scripts are split at turn
  or sentence boundaries into sequential requests of up to about 3,500 spoken
  characters each, generated with progress, and joined into one WAV; after a
  failure or cancellation, generation can resume from the unfinished part
  without redoing completed parts
- **Global speed 0.75x–1.50x** — local pitch-preserving processing for the
  preview, combined download, and per-turn export, with no extra API request;
  speaker voice samples stay at normal speed
- **Cancel & timeout** — each part is limited to **120 seconds** and generation
  can be cancelled with the **Cancel** button ("Batal" in the UI)
- **87 unit tests** — parser, API key, workspace, WAV, generate, and server

## 🚀 How to use

1. Get a free Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Paste the key in the bar at the top of the page.
3. Write a dialogue in this format:

   ```
   Speaker 1: Grandma, this coffee is so bitter! <short pause> Where's the palm sugar?
   Speaker 2: <chuckle> I told you, tubruk is the only right way.
   Speaker 1: Then you make it, Grandma. <laugh>
   ```

4. Set each speaker's prebuilt voice + style, or a per-line style in the
   **Parsed Turns** tab. Supported vocal tags: `<short pause>`,
   `<long pause>`, `<chuckle>`, `<sigh>`, `<gasp>`, `<laugh>`, `<breath>`,
   `|mhm|`, `|yeah|`.
5. Press **Generate Audio** → listen in the player → **Download .WAV**.

## 🎙️ Voice list

30 Gemini prebuilt voices, grouped by the categories in the Gemini
documentation. Defaults: Speaker 1 = **Puck**, Speaker 2 = **Leda**,
Speaker 3 = **Charon**.

**Female (14):** Zephyr, Kore, Leda, Aoede, Callirrhoe, Autonoe, Despina,
Erinome, Laomedeia, Achernar, Gacrux, Pulcherrima, Vindemiatrix, Sulafat.

**Male (16):** Puck, Charon, Fenrir, Orus, Enceladus, Iapetus, Umbriel,
Algieba, Algenib, Rasalgethi, Alnilam, Schedar, Achird, Zubenelgenubi,
Sadachbia, Sadaltager.

## 💻 Run locally

```bash
bun install     # or: npm install
bun run dev     # open http://localhost:3000
```

Dev mode already proxies `/api/generate` to the local Cloudflare Pages
Function, so generating works right away without deploying.

```bash
bun run build   # production build to dist/
bun test        # 87 unit tests (parser, API key, workspace, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## ☁️ Deploy (Cloudflare Pages)

1. Connect this repo to Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. No environment variable is required — each user enters their own API key
   on the page (BYOK). The `functions/api/` folder automatically becomes the
   Pages Function for the `/api/generate` endpoint.

## ⚙️ How it works (short version)

- `src/utils/transcriptParser.ts` — splits the script into turns per speaker,
  preserves vocal tags, and builds the Gemini `speechConfig` payload.
- `functions/api/generate.ts` — Pages Function: validates the key + validates
  voices + sanitizes turns, then calls `gemini-3.8-flash-tts` (v1beta,
  `multiSpeakerVoiceConfig`). The raw PCM response is wrapped into a 24 kHz
  16-bit mono WAV.
- `src/utils/workspaceStorage.ts` — autosaves the script + speaker settings.
- `src/utils/apiKeyUtils.ts` — saves/reads the API key in `localStorage`.
- `src/utils/generateAudio.ts` — one generate request; callers apply a
  120-second timeout per part and cancellation (AbortController).
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — sequential
  auto-chunking, PCM joining, and local WSOLA speed processing.

## ⚠️ Limitations (Beta v0.1.3)

- Audio can be downloaded as one combined file for the whole dialogue, or per turn as numbered files (01.wav, 02.wav, ...) bundled in one ZIP.
- Combined generation supports at most **2 speakers** (a Gemini API limit).
  A script with only one speaker is generated in single-voice mode
  automatically; a script with 3 speakers can still use per-turn export.
- Scripts are limited to **15,000 characters**. Long scripts use several
  sequential requests of up to about 3,500 spoken characters each — so they
  also use more of your API request quota — and each part is limited to
  **120 seconds** (per part, not for the whole script).
- The model is hardcoded to `gemini-3.8-flash-tts`; no other model can be
  selected yet.
- The `/api/generate` endpoint has no rate limit; don't deploy it publicly
  without extra protection if the key is a shared one.

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: fork, create a branch,
run `bun test` and `tsc --noEmit` before opening a PR, then open a PR
against `main`.

## 📄 License

[MIT](LICENSE) © 2026 kurokichi-dev.
