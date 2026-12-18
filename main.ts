// main.ts — entry plumbing for "Paper Cranes & Thunder".
// Copies game/ and screenshots/ beside this file into MAKEFUN_OUTPUT_DIR
// (default /output) and writes dossier.json there via the kit's
// buildDossier, under the bounty caps. Run: node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function treeStats(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  if (!existsSync(dir)) return { files, bytes };
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeStats(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files++;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

// Read pixel dimensions straight from a JPEG's SOF segment (no decoder).
function jpegDimensions(path: string): { width: number; height: number } | null {
  const buf = readFileSync(path);
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

// Per-screenshot inspection: name, bytes, dimensions, cap warnings.
function inspectScreenshots(shotsDir: string): void {
  const expected = ['1-play.jpg', '2-title.jpg', '3-win.jpg', '4-loss.jpg'];
  for (const name of expected) {
    const path = join(shotsDir, name);
    if (!existsSync(path)) {
      console.warn(`warning: screenshot ${name} is missing`);
      continue;
    }
    const bytes = statSync(path).size;
    const dims = jpegDimensions(path);
    const size = dims ? `${dims.width}x${dims.height}` : 'dimensions unreadable';
    const over = bytes > CAPS.screenshots.max_bytes;
    console.log(`  screenshot ${name}: ${bytes} bytes, ${size}${over ? ' — OVER 262144 byte cap!' : ' [OK]'}`);
    if (over) console.warn(`warning: screenshot ${name} exceeds the 262144 byte cap`);
  }
}

function main(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }

  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.'))
    : [];
  if (shots.length === 0) {
    console.warn('warning: no screenshots found in screenshots/ — dossier will have no images');
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(here, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const game = treeStats(join(here, 'game'));
  inspectScreenshots(shotsDir);
  console.log(
    `paper-cranes-thunder: ${game.files} game files, ${game.bytes} game bytes, ` +
    `dossier ${dossier.byteLength} bytes -> ${join(outDir, 'dossier.json')}`,
  );
}

main();
