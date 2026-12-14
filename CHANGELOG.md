# Changelog

All notable changes to Dialoq Studio are documented here.

## 1.0.0 — 2026-12-14

- **Recording-room UI** — cast rail, large script editor, and audio deck;
  mobile bottom nav (Script | Voices | Audio), new-user onboarding, and a
  help button.
- **Multiple local projects** — create, open, rename, duplicate, and delete,
  all autosaved in the browser. The v0.1.3 workspace is migrated
  automatically into the first project. Projects export/import as versioned
  JSON (`.dialoq.json`) without the API key, and imports are strictly
  validated.
- **Local generation history** (IndexedDB) — the last 12 results, up to
  200 MB total, oldest cleaned up automatically; play, re-download, or
  delete.
- **Character presets** — 6 built-in plus up to 40 custom presets
  (name + voice + style), applicable to any speaker slot.
- **Local audio finishing** — peak normalization to -1 dBFS (gain capped at
  +12 dB), conservative start/end silence trimming, and a 10 ms fade.
  Toggles live in the audio deck, with no extra API request, and apply to
  the preview, combined download, and per-turn export.
- **Refresh-proof resume** — auto-chunking progress is kept in IndexedDB per
  project, keyed by a fingerprint of the script, voices, and styles.
- **Endpoint hardening** — `/api/generate` accepts POST only, requires JSON,
  caps the request body at 256 KiB, rejects cross-site `Origin` headers,
  validates voices and character counts, and returns sanitized
  Indonesian/English errors. There is still no built-in server rate limit;
  public deployments should add Cloudflare rate limiting (a WAF rule needs
  your own zone/domain, or use a KV / rate-limiting binding).
- **Privacy wording corrected** — the API key is stored in the browser's
  `localStorage`, sent with each request to Dialoq's Pages Function, and
  forwarded from there to Google; it is not stored on the server. Projects,
  history, and resume data live only in the user's browser.
- Unchanged limits: 15,000-character scripts, sequential chunks of about
  3,500 spoken characters (long scripts therefore use several Gemini
  requests), 120-second timeout per part, at most 2 speakers per combined
  generate (Gemini limit; per-turn export allows 3), 30 voices, global speed
  0.75x–1.50x with normal pitch, templates, voice preview,
  Indonesian | English interface, `gemini-3.8-flash-tts`, BYOK.
- 132 unit tests.

## 0.1.3 Beta — 2026-12-14

- Auto-chunking for scripts up to 15,000 characters, split into sequential
  requests and joined into one WAV.
- Global speed 0.75x–1.50x with normal pitch, processed locally.

## 0.1.2 Beta — 2026-12-10

- Voice preview per speaker.
- Dialogue templates.
- Per-turn export as numbered WAV files in one ZIP.
- CI.

## 0.1.1 Beta — 2026-12-10

- Same-speaker handling fixes.
- Single-voice mode for one-speaker scripts.
- Indonesian | English interface.

## 0.1.0 Beta — 2026-12-09

- First release: 3 speaker slots and 30 Gemini prebuilt voices.
