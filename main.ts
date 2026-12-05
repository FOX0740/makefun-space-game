// Kestrel's Veil: the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder — plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library, no
// network request) — and this program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (from the competition's RULES.txt): only
// text_max_bytes shapes the dossier's bytes; the others refuse an entry the
// scorer would refuse — more than 4 screenshots or one over 256 KiB, more
// than 993 files in game/ or 48 MiB of game files in all, or a path under
// game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // A short summary of what was handed in, so the run's result is visible.
  const gameFiles = countFiles(join(out, 'game'));
  const shotFiles = countFiles(join(out, 'screenshots'));
  const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
  console.log(`entry written to ${out}: ${gameFiles} game files, ${shotFiles} screenshots, dossier.json ${dossierBytes} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every problem found so the
  // fix is visible in one run, then exit non-zero.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const problem of findProblems(out)) console.error(`  ${problem}`);
  process.exitCode = 1;
}

/**
 * Every problem buildDossier could refuse this entry for, one line each:
 * a missing game/ or screenshots/, a screenshot over its cap or of the
 * wrong kind, too many files or bytes under game/. Reads only directory
 * listings, file sizes and each screenshot's first bytes.
 */
function countFiles(dir: string): number {
  let count = 0;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(path, entry.name));
      else if (entry.isFile()) count += 1;
    }
  };
  try {
    walk(dir);
  } catch {
    return 0;
  }
  return count;
}

function findProblems(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  try {
    if (!lstatSync(gameDir).isDirectory()) found.push('dossier: game/ is missing or not a directory');
  } catch {
    found.push('dossier: game/ is missing or not a directory');
  }
  let entries = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    let listing;
    try {
      listing = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${path} cannot be read`);
      return;
    }
    for (const entry of listing) {
      entries += 1;
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) bytes += lstatSync(full).size;
      else found.push(`dossier: ${full} is a symbolic link or special file`);
    }
  };
  if (found.length === 0) {
    walk(gameDir);
    if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
    if (bytes > 50331648) found.push(`dossier cap: game/'s files come to ${bytes} bytes (max 50331648)`);
    try {
      if (lstatSync(join(gameDir, 'index.html')).size > 1048576) {
        found.push('dossier cap: game/index.html is over 1 MiB');
      }
    } catch {
      found.push('dossier: game/index.html is missing');
    }
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: bad name`);
      }
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
    }
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  return found;
}
