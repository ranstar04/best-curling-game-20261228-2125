// Button & Brush — championship curling, handed in as a static browser game.
//
// This program is the hand-in step only. The playable game lives under game/
// (plain HTML, CSS and ES modules, no build step, no network), and the
// screenshots of it live under screenshots/. Running this file copies both
// folders to the output directory and writes dossier.json there with the
// kit's buildDossier, so the judge reads exactly the game that ships.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer itself applies: at most four screenshots of 256 KiB,
// a game tree that leaves room beside them in the output, and a dossier
// text budget that shapes which source lines the judge outline can show.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  if (!existsSync(from)) throw new Error(`missing ${from} beside main.ts`);
  cpSync(from, to, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree(join(here, 'game'), join(outDir, 'game'));
copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));

// A one-line inventory of what was handed in, so a local run shows at a
// glance that the game modules and screenshots all made the trip.
function inventory(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = inventory(path);
      files += sub.files;
      bytes += sub.bytes;
    } else {
      files++;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}
const gameInv = inventory(join(outDir, 'game'));
const shotInv = inventory(join(outDir, 'screenshots'));
console.log(
  `Button & Brush: ${gameInv.files} game files (${gameInv.bytes} bytes), `
  + `${shotInv.files} screenshots, dossier.json written to ${outDir}`,
);
