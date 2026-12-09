// Decodes binary assets stored as base64 text under assets-src/ back to
// their original paths before the site builds.
//
// Why: the GitHub snapshot push used for this repo is text-only, so binary
// files (logo, favicon) are stored as *.b64 text instead. The decoded files
// are build artifacts, NOT committed — see .gitignore.
//
// Layout: assets-src/<relative-path>.b64  ->  <relative-path>
// Example: assets-src/public/logo.webp.b64 -> public/logo.webp
//
// Run automatically via the `prebuild` / `predev` npm scripts. Safe to run
// repeatedly: files whose decoded bytes already match are left untouched.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsSrc = path.join(repoRoot, 'assets-src');

async function* walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile() && entry.name.endsWith('.b64')) yield full;
  }
}

let decoded = 0;
let skipped = 0;
try {
  for await (const b64Path of walk(assetsSrc)) {
    const rel = path.relative(assetsSrc, b64Path).replace(/\.b64$/, '');
    const outPath = path.join(repoRoot, rel);
    const bytes = Buffer.from((await fs.readFile(b64Path, 'utf8')).trim(), 'base64');
    let existing = null;
    try {
      existing = await fs.readFile(outPath);
    } catch {
      // Not decoded yet — write it below.
    }
    if (existing && existing.equals(bytes)) {
      skipped += 1;
      continue;
    }
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, bytes);
    decoded += 1;
    console.log(`decode-assets: ${rel} (${bytes.length} bytes)`);
  }
} catch (err) {
  if (err.code === 'ENOENT') {
    console.log('decode-assets: no assets-src/ directory, nothing to decode.');
  } else {
    throw err;
  }
}
console.log(`decode-assets: ${decoded} decoded, ${skipped} already up to date.`);
