// Aurora Rescue — hand-in program.
// Copies game/ and screenshots/ from this repository to the output
// directory (MAKEFUN_OUTPUT_DIR, default /output) and writes
// dossier.json with the kit's buildDossier. The walk is sorted and the
// copies are byte-for-byte, so two runs write identical output.

import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeSorted(fromDir: string, toDir: string): number {
  let files = 0;
  const entries = readdirSync(fromDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(fromDir, entry.name);
    const to = join(toDir, entry.name);
    if (entry.isDirectory()) {
      mkdirSync(to, { recursive: true });
      files += copyTreeSorted(from, to);
    } else if (entry.isFile()) {
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
      files += 1;
    }
  }
  return files;
}

mkdirSync(outputDir, { recursive: true });
const gameFiles = copyTreeSorted(join(repoRoot, 'game'), join(outputDir, 'game'));
const shotFiles = copyTreeSorted(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

const dossierBytes = statSync(join(outputDir, 'dossier.json')).size;
console.log(
  `aurora-rescue: copied ${gameFiles} game files and ${shotFiles} screenshots `
  + `to ${relative(process.cwd(), outputDir) || outputDir}; dossier.json ${dossierBytes} bytes`,
);
