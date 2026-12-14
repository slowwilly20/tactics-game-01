// Gong Penjaga — hand-in program. Copies the playable game and its screenshots
// to the output directory and writes dossier.json exactly as the kit's
// buildDossier produces it, then prints a deterministic balance summary
// from the game's own rules engine (game/src/world.js).

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
// @ts-expect-error plain ES module shared with the browser game
import { simulateMany } from './game/src/world.js';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

// The gate's caps: 160 KiB of dossier text, 3-4 screenshots of at most
// 256 KiB, at most 993 entries and 48 MiB under game/.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

// Balance evidence, replayed through the same engine the browser runs:
// both sides are driven by the game's AI with fixed seeds, so this summary
// is identical on every run.
const summary = simulateMany(300, 20261214);
console.log('GONG PENJAGA — Guardians of the Village Gate');
console.log('Turn-based tactics on an 11x8 sawah grid: 4 guardians, 6 spirits,');
console.log('and a gamelan beat (Kenong, Kempul, GONG) that empowers guardians only.');
console.log(
  `Auto-vs-auto simulation: ${summary.guardianWins}/${summary.battles} guardian wins `
  + `(${(summary.winRate * 100).toFixed(1)}%), average ${summary.avgRounds.toFixed(2)} rounds, `
  + `${summary.avgGuardiansStanding.toFixed(2)} guardians standing.`,
);
console.log(`Dossier written to ${join(outputDir, 'dossier.json')} (${dossier.length} bytes).`);
