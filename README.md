# Dialoq Studio

Read in: [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[Try it live → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio is a multi-speaker Text-to-Speech (TTS) studio in the browser,
powered by **Gemini 3.8 Flash TTS**. Write a dialogue with up to **3 speaker
slots** (any **2 speakers per combined generate** — a Gemini API limit), set
each speaker's voice and speaking style, generate, then listen and download
the result as a **WAV file (24 kHz, 16-bit mono)**.

> **v1.0.0** — a single page, no account, no server of its own for data.
> Your API key (Bring Your Own Key) is stored in the browser's
> `localStorage`, sent with each request to Dialoq's Cloudflare Pages
> Function, and forwarded from there to Google; it is not stored on the
> server. Projects, history, and resume data live only in your browser.

## ✨ Features

- **Recording-room UI** — a cast rail, a large script editor, and an audio
  deck; on mobile, a bottom nav switches between Script | Voices | Audio.
  New users get a short onboarding, and a help button brings it back anytime
- **Multiple local projects** — create, open, rename, duplicate, and delete
  projects, all autosaved in the browser; your v0.1.3 workspace is migrated
  automatically into your first project. Projects export and import as
  versioned JSON (`.dialoq.json`) **without your API key**, and imports are
  strictly validated
- **Local generation history** (IndexedDB) — the last **12 results**, up to
  **200 MB** total, with the oldest cleaned up automatically; play,
  re-download, or delete any of them
- **Character presets** — 6 built-in plus up to 40 of your own
  (name + voice + style), applicable to any speaker slot
- **Local audio finishing** — peak normalization to -1 dBFS (gain capped at
  +12 dB), conservative silence trimming at the start/end, and a 10 ms fade;
  toggles live in the audio deck, no extra API request, and it applies to the
  preview, combined download, and per-turn export
- **Refresh-proof resume** — auto-chunking progress is kept in IndexedDB per
  project (keyed by a fingerprint of the script, voices, and styles), so an
  interrupted long script can continue from the unfinished part even after a
  page refresh
- **3 speaker slots** in one dialogue, each with its own voice and style
  (a combined generate uses at most **2 speakers** — the Gemini API limit;
  lines from the same speaker in a row are merged automatically)
- **30 Gemini prebuilt voices**, grouped into **Female (14)** and **Male (16)**
- **Vocal tags** — insert `<chuckle>`, `<sigh>`, `<laugh>`, pauses, and more
  directly in the script
- **Per-line style** — speaking style can be overridden per turn in the
  *Parsed Turns* tab
- **Voice preview per speaker** — hear a short sample of the selected voice
  before generating
- **Dialogue templates** — 4 built-in templates, plus up to 20 templates you
  save yourself in the browser
- **Player + Download .WAV** — listen to the generated audio, then download it
  as one combined file, or use **per-turn export** for numbered files
  (01.wav, 02.wav, ...) in one ZIP — per-turn export also works with 3 speakers
- **Auto-chunking up to 15,000 characters** — long scripts are split at turn
  or sentence boundaries into sequential requests of up to about 3,500 spoken
  characters each, generated with progress, and joined into one WAV
- **Global speed 0.75x–1.50x** — local pitch-preserving processing for the
  preview, combined download, and per-turn export, with no extra API request;
  speaker voice samples stay at normal speed
- **Cancel & timeout** — each part is limited to **120 seconds** and generation
  can be cancelled with the **Cancel** button ("Batal" in the Indonesian UI)
- **Indonesian | English interface**, switchable in the top bar
- **132 unit tests** — parser, API key, projects, presets, history/resume,
  finishing, WAV, generate, and server

## 🚀 How to use

1. Get a free Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Paste the key in the bar at the top of the page. First time here? The
   onboarding walks you through it, and the help button reopens it.
3. Create or open a project, then write a dialogue in the editor:

   ```
   Speaker 1: Grandma, this coffee is so bitter! <short pause> Where's the palm sugar?
   Speaker 2: <chuckle> I told you, tubruk is the only right way.
   Speaker 1: Then you make it, Grandma. <laugh>
   ```

4. In the cast rail, set each speaker's prebuilt voice + style (or apply a
   character preset), or a per-line style in the **Parsed Turns** tab.
   Supported vocal tags: `<short pause>`, `<long pause>`, `<chuckle>`,
   `<sigh>`, `<gasp>`, `<laugh>`, `<breath>`, `|mhm|`, `|yeah|`.
5. Press **Generate Audio** in the audio deck → listen in the player →
   **Download .WAV**. Speed and finishing toggles are in the deck too, and
   past results stay available under **History**.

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
bun run test    # 132 unit tests (parser, API key, projects, presets, history/resume, finishing, WAV, generate, server)
bun run lint    # tsc --noEmit
```

## ☁️ Deploy (Cloudflare Pages)

1. Connect this repo to Cloudflare Pages (framework preset: **Vite**,
   build command `npm run build`, output directory `dist`).
2. No environment variable is required — each user enters their own API key
   on the page (BYOK). The `functions/api/` folder automatically becomes the
   Pages Function for the `/api/generate` endpoint.

The endpoint accepts POST only, requires JSON, caps the request body at
256 KiB, rejects cross-site `Origin` headers, validates voices and character
counts, and returns sanitized errors in Indonesian/English. It has **no
built-in server rate limit**: if you deploy publicly, add Cloudflare rate
limiting in front of it (a WAF rate limiting rule needs your own
zone/domain, or use a KV / rate-limiting binding).

## ⚙️ How it works (short version)

- `src/utils/transcriptParser.ts` — splits the script into turns per speaker,
  preserves vocal tags, and builds the Gemini `speechConfig` payload.
- `functions/api/generate.ts` — Pages Function: validates the request
  (method, origin, body size, voices, character counts) and sanitizes turns,
  then calls `gemini-3.8-flash-tts` (v1beta, `multiSpeakerVoiceConfig`) with
  the user's key. The raw PCM response is wrapped into a 24 kHz 16-bit mono
  WAV. The key is never stored or logged.
- `src/utils/projects.ts` — multiple local projects, autosave, v0.1.3
  workspace migration, and validated `.dialoq.json` import/export.
- `src/utils/audioStore.ts` — IndexedDB generation history (12 entries /
  200 MB) and per-project resume records.
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — character presets
  and local finishing (normalize / trim silence / fade).
- `src/utils/apiKeyUtils.ts` — saves/reads the API key in `localStorage`.
- `src/utils/generateAudio.ts` — one generate request; callers apply a
  120-second timeout per part and cancellation (AbortController).
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — sequential
  auto-chunking, PCM joining, and local WSOLA speed processing.

## ⚠️ Limitations (v1.0.0)

- Combined generation supports at most **2 speakers** (a Gemini API limit).
  A script with only one speaker is generated in single-voice mode
  automatically; a script with 3 speakers can still use per-turn export
  (numbered files 01.wav, 02.wav, ... in one ZIP).
- Scripts are limited to **15,000 characters**. Long scripts use several
  sequential Gemini requests of up to about 3,500 spoken characters each —
  so they also use more of your API request quota — and each part is limited
  to **120 seconds** (per part, not for the whole script).
- The model is fixed to `gemini-3.8-flash-tts`; no other model can be
  selected.
- There is **no built-in server rate limit** (see Deploy above).
- Projects, history, presets, and resume data live only in your browser: if
  you clear browser storage (or switch browsers/devices), they are gone.
  Export projects you care about as `.dialoq.json`.

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: fork, create a branch,
run `bun run test` and `bun run lint` before opening a PR, then open a PR
against `main`.

## 📄 License

[MIT](LICENSE) © 2026 kurokichi-dev.
