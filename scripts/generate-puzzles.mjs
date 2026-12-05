// Appends new daily puzzles to src/data/puzzles.json.
//
// Only ever ADDS dates after the last one in puzzles.json. Existing dates
// are kept byte-for-byte because they may already have been played.
// Usage: node scripts/generate-puzzles.mjs [--to=YYYY-MM-DD]
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { EPOCH, generatePuzzle } from './puzzle-generator.mjs';

const NUM_DAYS = 171; // default batch size when --to is not given

const formatDateKey = (date) => date.toISOString().slice(0, 10);

const outPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'puzzles.json');
const puzzles = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : {};
const lastExisting = Object.keys(puzzles).sort().at(-1);
const start = new Date(`${lastExisting || EPOCH}T00:00:00Z`);
if (lastExisting) start.setUTCDate(start.getUTCDate() + 1);
const toArg = process.argv.find((a) => a.startsWith('--to='));
const end = toArg
  ? new Date(`${toArg.slice(5)}T00:00:00Z`)
  : new Date(start.getTime() + (NUM_DAYS - 1) * 86400000);

let added = 0;
for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
  const dateKey = formatDateKey(d);
  puzzles[dateKey] = generatePuzzle(dateKey).puzzle;
  added++;
}

writeFileSync(outPath, JSON.stringify(puzzles, null, 2));
console.log(`Added ${added} puzzles (${formatDateKey(start)} to ${formatDateKey(end)}) -> ${outPath}`);
