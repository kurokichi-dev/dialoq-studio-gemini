# Contributing to Dialoq Studio

Thank you for wanting to contribute! The flow is short:

## How to contribute

1. **Fork** this repo, then clone your fork.
2. Create a new branch from `main`, e.g. `fix/short-description` or
   `feat/feature-name`.
3. Make your changes, then run these before opening a PR:

   ```bash
   bun run test    # all unit tests must pass
   bun run lint    # typecheck (tsc --noEmit) must be clean
   ```

4. Open a **Pull Request against `main`** with a short description: what
   changed and why.

## Things to keep in mind

- Small, focused changes are preferred over a big refactor all at once.
- Never commit API keys, secrets, or any `.env` file.
- The user's API key (BYOK) is stored only in the browser's `localStorage`,
  sent with each request to the Pages Function, and forwarded from there to
  Google — it is never stored or logged on the server. Keep that principle
  in every change.
- Projects, history, presets, and resume data stay in the user's browser;
  project exports must never include the API key.
- If in doubt, open an issue first before writing code.
