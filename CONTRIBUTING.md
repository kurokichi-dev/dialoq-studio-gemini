# Contributing to Dialoq Studio

Thank you for wanting to contribute! The flow is short:

## How to contribute

1. **Fork** this repo, then clone your fork.
2. Create a new branch from `main`, e.g. `fix/short-description` or
   `feat/feature-name`.
3. Make your changes, then run these before opening a PR:

   ```bash
   bun test        # all unit tests must pass
   tsc --noEmit    # typecheck must be clean
   ```

4. Open a **Pull Request against `main`** with a short description: what
   changed and why.

## Things to keep in mind

- This project is still **Beta v0.1.2** — small, focused changes are preferred
  over a big refactor all at once.
- Never commit API keys, secrets, or any `.env` file.
- The user's API key (BYOK) is never stored on the server — keep that
  principle in every change.
- If in doubt, open an issue first before writing code.
