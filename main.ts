// Sunset Strikers — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the vendored make.fun
// library, exactly as the kit asks. It never deletes anything: the output
// directory is created if missing and files are copied over it.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// MAKEFUN_OUTPUT_DIR: unset -> ./out beside this file; an absolute path is
// used as-is; a relative path is resolved against this file's directory.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));

function resolveOutputDir(): string {
  const env = process.env.MAKEFUN_OUTPUT_DIR;
  if (env === undefined || env === '') return join(ROOT, 'out');
  return isAbsolute(env) ? env : resolve(ROOT, env);
}

const out = resolveOutputDir();

// Copy the game and its screenshots in. cpSync overwrites files that are
// already there; nothing is ever removed from the output directory.
mkdirSync(out, { recursive: true });
cpSync(join(ROOT, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(ROOT, 'screenshots'))) {
  cpSync(join(ROOT, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (from the kit's RULES.txt): only text_max_bytes
// shapes the dossier's bytes; the rest refuse an entry the scorer would
// refuse, so a local run reports them before submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((n) => !n.startsWith('.'))
    .sort();
  console.log(`dossier.json written (${Buffer.byteLength(dossier)} bytes)`);
  console.log(`game/ + ${shots.length} screenshot(s) in ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of findRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the copied tree, one line each.
 * buildDossier stops at the first it meets; this walks the whole tree so a
 * single local run lists everything that needs fixing.
 */
function findRefusals(dir: string): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const abs = rel === '' ? gameDir : join(gameDir, rel);
      let listing;
      try {
        listing = readdirSync(abs, { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel} cannot be read`);
        continue;
      }
      for (const e of listing) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          found.push(`dossier cap: game/${path} is a path over ${n(GAME_PATH_MAX_BYTES)} bytes`);
        }
        entries++;
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) bytes += st.size;
        else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    if (entries > 993) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max 993)`);
    if (bytes > 50331648) found.push(`dossier cap: game/'s files come to ${n(bytes)} bytes (max 50,331,648)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${n(lstatSync(index).size)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) {
      found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${DOSSIER_MAX_IMAGES})`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const file = join(shotsDir, name);
      if (lstatSync(file).size > DOSSIER_MAX_BYTES) {
        found.push(`dossier cap: screenshots/${name} is ${n(lstatSync(file).size)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
      }
      const head = readFileSync(file).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return found;
}
