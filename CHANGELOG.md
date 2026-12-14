# Changelog

All notable changes to Dialoq Studio are documented here.

## 1.0.0 — 2026-12-14

- **Efficient and Consistent generation modes** — Efficient (the default)
  keeps the existing multi-speaker auto-chunking: at most 2 speakers in
  combined audio and the fewest requests. Consistent generates each logical
  turn as its own single-speaker request, with only that speaker configured
  (consecutive same-speaker script lines may first merge into one logical
  turn), because Gemini can occasionally swap or change a voice at an
  internal speaker boundary in a multi-speaker request. Consistent therefore
  supports 3 speakers in the combined audio; a turn longer than about 3,500
  spoken characters is split within that turn, so requests can outnumber
  turns, and the deck shows the accurate planned turn/request count first.
  Requests run sequentially with a 1-second delay before the next newly
  generated request after a newly successful one, inter-turn boundaries aim
  for 280 ms of total silence (only the deficit is added; existing silence is
  neither doubled nor trimmed), progress resumes from IndexedDB per project,
  and speed/finishing stay local. Consistent mode does not guarantee an
  identical voice — timbre and prosody may vary slightly between requests.
- **Google quota (429) guidance in both modes** — RPM/RPD/token limits vary by
  project and tier and are never invented. A 429 stops generation cleanly
  with no automatic retry, shows the saved requests (X/Y) and complete turns,
  counts down a per-minute wait when Google provides one, advises waiting or
  shortening the script for a token limit, notes that the requests-per-day
  (RPD) limit resets at midnight Pacific time per Google's documentation
  (requests per day only, not tokens), and links unknown limits to the
  official [Google AI Studio rate-limit page](https://aistudio.google.com/rate-limit?timeRange=last-28-days).
  Contiguous saved parts from the start can be downloaded as partial audio
  and the remainder resumed later; per-turn export also stops on a 429,
  keeping the successful turns in the ZIP.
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
- **Refresh-proof resume** — generation progress in either mode is kept in
  IndexedDB per project, keyed by a fingerprint of the mode, script, voices,
  and styles.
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
- Other limits unchanged: 15,000-character scripts, up to about 3,500 spoken
  characters per request, 120-second timeout per request, 30 voices, global
  speed 0.75x–1.50x with normal pitch, templates, voice preview,
  Indonesian | English interface, `gemini-3.8-flash-tts`, BYOK. Combined
  speakers now depend on the mode: at most 2 in Efficient, 3 in Consistent
  (per-turn export also allows 3).
- Unit tests, including generation modes and 429 guidance.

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
