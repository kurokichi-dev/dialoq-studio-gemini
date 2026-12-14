# Dialoq Studio

**Free, open-source Gemini multi-speaker TTS for dialogue scripts — in
your browser, with your own API key.**

Read in: [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · [日本語](README.ja.md) · [中文](README.zh.md)

[![License: MIT](https://img.shields.io/github/license/kurokichi-dev/dialoq-studio-gemini-tts)](LICENSE)
[![Live demo](https://img.shields.io/website?url=https%3A%2F%2Fdialoq-studio.pages.dev&label=demo)](https://dialoq-studio.pages.dev)
[![Version](https://img.shields.io/badge/version-1.0.0-blue)](https://dialoq-studio.pages.dev)

**[Try it live → dialoq-studio.pages.dev](https://dialoq-studio.pages.dev)**

Dialoq Studio turns dialogue scripts into spoken audio with **Gemini 3.8
Flash TTS**. Set up to **3 speaker slots** from **30 prebuilt voices**, give
each speaker a speaking style, and generate scripts of up to **15,000
characters**. Download one combined **WAV (24 kHz, 16-bit mono)** or per-turn
WAV files in a **ZIP** — no account needed.

What sets it apart is the choice of generation mode: **Efficient** (the
default) uses multi-speaker requests, for at most 2 speakers in combined
audio and fewer requests, while **Consistent** generates each logical turn in
its own single-speaker request — so no other speaker enters that request —
and supports up to 3 speakers. Consistent uses more quota and does not
guarantee an identical voice between requests.

> **v1.0.0** — a single page with no server of its own for data. It is
> bring-your-own-key (BYOK): generation uses your own Gemini API key and
> quota. The key is stored in the browser's
> `localStorage`, sent with each request to Dialoq's Cloudflare Pages
> Function, and forwarded from there to Google; it is not stored on the
> server. Projects, history, and resume data live only in your browser.

## ✨ Features

- **Two generation modes** — **Efficient** (default) groups turns into
  multi-speaker auto-chunking requests for at most 2 speakers and uses fewer
  requests; **Consistent** generates each logical turn separately with only
  that speaker in the request, supports 3 speakers in the combined audio,
  and shows the planned turn/request count before you generate. Consistent
  uses more quota and is not a guarantee of an identical voice (see
  *Generation modes and Google quota* below)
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
- **Refresh-proof resume** — generation progress in either mode is kept in
  IndexedDB per project (keyed by a fingerprint of the mode, script, voices,
  and styles), so an interrupted script can continue from the unfinished
  requests even after a page refresh, without regenerating saved parts
- **3 speaker slots** in one dialogue, each with its own voice and style.
  Combined audio supports at most **2 speakers in Efficient mode** (the
  Gemini multi-speaker limit) and **3 speakers in Consistent mode**;
  consecutive lines from the same speaker may be merged into one logical turn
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
- **Auto-chunking up to 15,000 characters** — Efficient mode splits long
  scripts at turn or sentence boundaries into sequential requests of up to
  about 3,500 spoken characters each. Consistent mode keeps each logical
  turn separate and splits only a turn longer than about 3,500 spoken
  characters, so its request count can exceed its turn count. Progress is
  shown and the parts are joined into one WAV
- **Global speed 0.75x–1.50x** — local pitch-preserving processing for the
  preview, combined download, and per-turn export, with no extra API request;
  speaker voice samples stay at normal speed
- **Cancel & timeout** — each part is limited to **120 seconds** and generation
  can be cancelled with the **Cancel** button ("Batal" in the Indonesian UI)
- **Indonesian | English interface**, switchable in the top bar
- **Unit tests** — parser, API key, projects, presets, history/resume,
  generation modes, quota (429) guidance, finishing, WAV, generate, and server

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
5. In the audio deck, choose **Efficient** or **Consistent** and check the
   planned turn/request count, then press **Generate Audio** → listen in the
   player → **Download .WAV**. Speed and finishing toggles are in the deck
   too, and past results stay available under **History**.

## 🎛️ Generation modes and Google quota

**Efficient (default).** Turns are grouped by auto-chunking into multi-speaker
requests of up to about 3,500 spoken characters. In this mode, a combined
generate can use at most **2 speakers**, because that is what a Gemini multi-speaker request
accepts, and it uses the fewest requests. A one-speaker script is sent in
single-voice mode automatically.

**Consistent.** In a multi-speaker request, Gemini can occasionally swap or
change a voice at an internal speaker boundary. Consistent mode avoids
putting another speaker in the request at all: each logical turn is generated
as its own single-speaker request, with only that speaker configured.
Consecutive script lines from the same speaker may first be merged into one
logical turn. This also allows **3 speakers in the combined audio**. A turn
longer than about 3,500 spoken characters is split within that turn, so the
number of requests can be higher than the number of turns; the deck shows the
accurate planned turn and request count before you generate.

Consistent requests run sequentially, with a **1-second delay** before the
next newly generated request after a newly successful one (parts restored
from resume are skipped). Between turns, the target is **280 ms of total
boundary silence**: only the deficit is added, so silence already present in
the audio is neither doubled nor trimmed, and a longer existing pause is
left as it is. Parts of one long turn are joined directly. Progress is saved
in IndexedDB per project for resume, and speed and finishing are still
processed locally with no extra API request. Consistent mode prevents another
speaker from entering a request, but it does **not** guarantee an identical
voice: timbre and prosody may still vary slightly between requests.

**Quota and 429s.** Consistent mode can make many more requests, so it can
use quota much faster. Google's requests-per-minute (RPM),
requests-per-day (RPD), and token limits vary by project and tier; Dialoq
does not invent a limit for your key. Check yours in
[Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days).
The same guidance applies in Efficient mode. On a 429, generation stops
cleanly with **no automatic retry** and shows how many requests (X/Y) and
complete turns are saved in this browser:

- **Per-minute limit:** if Google provides a wait time, the app shows a
  countdown; otherwise, wait a bit and resume once rather than pressing
  repeatedly.
- **Token limit:** wait for the limit to recover, or shorten the script
  (editing it discards the saved parts). Efficient mode uses fewer requests
  but a similar number of tokens, so it may not get past this limit.
- **Daily limit:** according to Google's documentation, the
  requests-per-day (RPD) limit resets at **midnight Pacific time**. That
  reset statement is for requests per day, not token limits.
- **Unknown limit:** Google did not say which limit was reached; check
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days)
  instead of retrying repeatedly.

If the saved parts form an unbroken, contiguous run from the start, you can
download that partial audio with the current speed and finishing, then resume
the remainder later. Per-turn export also stops on a 429 without an automatic
retry; turns that already succeeded are kept and downloaded in the ZIP.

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
git clone https://github.com/kurokichi-dev/dialoq-studio-gemini-tts.git
cd dialoq-studio-gemini-tts
bun install     # or: npm install
bun run dev     # open http://localhost:3000
```

Dev mode already proxies `/api/generate` to the local Cloudflare Pages
Function, so generating works right away without deploying.

```bash
bun run build   # production build to dist/
bun run test    # unit tests (parser, API key, projects, presets, history/resume, generation modes, 429 guidance, finishing, WAV, generate, server)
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
  then calls `gemini-3.8-flash-tts` (v1beta) with the user's key, in
  single-speaker or multi-speaker configuration depending on the request.
  The raw PCM response is wrapped into a 24 kHz 16-bit mono WAV, and only
  sanitized 429 metadata (limit kind, wait time, reported limit) is returned
  to the client. The key is never stored or logged.
- `src/utils/projects.ts` — multiple local projects, autosave, v0.1.3
  workspace migration, and validated `.dialoq.json` import/export.
- `src/utils/audioStore.ts` — IndexedDB generation history (12 entries /
  200 MB) and per-project resume records.
- `src/utils/presets.ts` / `src/utils/audioFinishing.ts` — character presets
  and local finishing (normalize / trim silence / fade).
- `src/utils/apiKeyUtils.ts` — saves/reads the API key in `localStorage`.
- `src/utils/generateAudio.ts` — one generate request; callers apply a
  120-second timeout per part and cancellation (AbortController).
- `src/utils/generationMode.ts` / `src/utils/rateLimitGuidance.ts` — the
  Efficient/Consistent request plans, the 1-second Consistent delay, the
  280 ms total inter-turn silence target, partial-audio joining, and the
  429 guidance.
- `src/utils/chunkPlanner.ts` / `src/utils/wavAudio.ts` — sequential
  auto-chunking, PCM joining (adding only the silence deficit at a boundary),
  and local WSOLA speed processing.

## ⚠️ Limitations (v1.0.0)

- **Efficient mode** supports at most **2 speakers** in combined audio (the
  Gemini multi-speaker limit). **Consistent mode** supports **3 speakers**
  by generating each logical turn in a single-speaker request, and per-turn
  export (numbered files 01.wav, 02.wav, ... in one ZIP) also supports 3.
  Consistent mode is not a guarantee of an identical voice: timbre and
  prosody may vary slightly between requests.
- Scripts are limited to **15,000 characters**, and each request covers up to
  about 3,500 spoken characters and is limited to **120 seconds** (per
  request, not for the whole script). Consistent mode makes at least one
  request per logical turn — more when a long turn is split — so check the
  planned count and your own RPM/RPD/token limits in
  [Google AI Studio](https://aistudio.google.com/rate-limit?timeRange=last-28-days);
  limits vary by project and tier.
- The model is fixed to `gemini-3.8-flash-tts`; no other model can be
  selected.
- There is **no built-in server rate limit** (see Deploy above). The 429
  guidance above is about Google's quota for your key, not a Dialoq limit.
- Projects, history, presets, and resume data live only in your browser: if
  you clear browser storage (or switch browsers/devices), they are gone.
  Export projects you care about as `.dialoq.json`.

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: fork, create a branch,
run `bun run test` and `bun run lint` before opening a PR, then open a PR
against `main`.

## 📄 License

[MIT](LICENSE) © 2026 kurokichi-dev.
