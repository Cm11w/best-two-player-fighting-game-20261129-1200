// Ember Clash — the hand-in program (Node 22, standard library only).
//
// It hands the game in: it copies this repository's game/ and screenshots/
// beside this file to /output (or MAKEFUN_OUTPUT_DIR outside the grader)
// and writes /output/dossier.json with buildDossier from the kit's vendored
// make.fun library. The program runs twice and both runs write the same
// bytes: it reads only this repository's files, writes only /output, and
// takes no input from the clock, the network or the environment beyond the
// output directory itself.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit's reference states them: the dossier
// text is capped at 160 KiB, at most 4 screenshots of 256 KiB each, game/
// at most 993 files and directories and 48 MiB in all.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name) {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  if (!existsSync(from)) {
    console.error(`main.ts: ${name}/ is missing beside main.ts`);
    process.exitCode = 1;
    return false;
  }
  cpSync(from, to, { recursive: true });
  return true;
}

// A pre-flight read of the deliverable before anything is copied: the
// page the browser opens must exist, and screenshots/ must hold 3 or 4
// images, the first by name the cover. buildDossier would refuse either,
// but naming it here keeps the failure in this program's own words.
function preflight() {
  const problems = [];
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    problems.push('game/index.html is missing (the page a browser opens)');
  }
  const shots = listShots();
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} image(s), not 3 or 4`);
  }
  return problems;
}

function listShots() {
  const dir = join(repoRoot, 'screenshots');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => statSync(join(dir, name)).isFile())
    .sort();
}

mkdirSync(outDir, { recursive: true });
const problems = preflight();
if (problems.length > 0) {
  for (const problem of problems) console.error(`main.ts: ${problem}`);
  process.exitCode = 1;
} else {
  const copiedGame = copyTree('game');
  const copiedShots = copyTree('screenshots');

  if (copiedGame && copiedShots) {
    const shots = listShots();
    console.log(`main.ts: game/ and ${shots.length} screenshot(s) copied to ${outDir}`);
    try {
      const dossier = buildDossier(outDir, caps);
      writeFileSync(join(outDir, 'dossier.json'), dossier);
      console.log(`main.ts: dossier.json written (${dossier.length} bytes)`);
    } catch (err) {
      if (!(err instanceof DossierError)) throw err;
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    }
  } else {
    process.exitCode = 1;
  }
}
