// Pure Pathways rules: date keys, path editing, solve detection, share text.
// No React or browser APIs here, so everything is unit-testable.

export const EPOCH = '2026-07-27';

// Puzzles roll over at midnight US Eastern, whatever the player's timezone.
export function getTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}

// Milliseconds from `now` until the next midnight in America/New_York,
// the moment the next puzzle unlocks, for any viewer timezone. DST shifts
// happen at 2am, so ET midnight is never skipped or repeated.
export function msUntilNextEtMidnight(now = new Date()) {
  const [y, m, d] = getTodayKey(now).split('-').map(Number);
  const wallMidnight = Date.UTC(y, m - 1, d + 1); // next ET midnight, read as if UTC
  // Shift by the ET offset; recheck at the candidate in case DST changed.
  let t = wallMidnight - etOffsetMs(wallMidnight);
  t = wallMidnight - etOffsetMs(t);
  return t - now.getTime();
}

const ET_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

// ET wall-clock time minus UTC at instant `ms` (-4h in EDT, -5h in EST).
function etOffsetMs(ms) {
  const p = Object.fromEntries(ET_PARTS.formatToParts(new Date(ms)).map((x) => [x.type, Number(x.value)]));
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.floor(ms / 1000) * 1000;
}

// Puzzles generated before purple was dropped from the palette still store
// it. Swap it for the generator's replacement at load time; ids (which
// saves key on) are untouched, so in-progress games keep working.
export const LEGACY_COLOR_REMAP = { '#a855f7': { name: 'white', hex: '#e2e8f0' } };

export function remapLegacyColors(puzzle) {
  if (!puzzle) return puzzle;
  return { ...puzzle, colors: puzzle.colors.map((c) => (LEGACY_COLOR_REMAP[c.hex] ? { ...c, ...LEGACY_COLOR_REMAP[c.hex] } : c)) };
}

// #1 on EPOCH, counting up one per day.
export function getPuzzleNumber(dateKey) {
  return Math.floor((new Date(dateKey) - new Date(EPOCH)) / 86400000) + 1;
}

export function cellKey([r, c]) {
  return `${r},${c}`;
}

const sameCell = (a, b) => a[0] === b[0] && a[1] === b[1];

const isAdjacent = ([r1, c1], [r2, c2]) => Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;

export function formatTime(seconds) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

// Lifetime play time: mm:ss under an hour, else "2h 05m".
export function formatTotalTime(seconds) {
  if (seconds < 3600) return formatTime(seconds);
  return `${Math.floor(seconds / 3600)}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}m`;
}

export function emptyPaths(colors) {
  return Object.fromEntries(colors.map((c) => [c.id, []]));
}

// cellKey -> colorId, for cells that are puzzle dots.
export function buildDotColorMap(colors) {
  const map = {};
  for (const c of colors) {
    for (const dot of c.dots) map[cellKey(dot)] = c.id;
  }
  return map;
}

// cellKey -> colorId of the path currently covering that cell.
export function buildCellOwner(paths) {
  const map = {};
  for (const [colorId, path] of Object.entries(paths)) {
    for (const pos of path) map[cellKey(pos)] = Number(colorId);
  }
  return map;
}

// A color is connected when its path runs from one of its dots to the other.
export function isColorComplete(color, path) {
  if (!path || path.length < 2) return false;
  const [d1, d2] = color.dots;
  const first = path[0];
  const last = path[path.length - 1];
  const onDot = (pos) => sameCell(pos, d1) || sameCell(pos, d2);
  return onDot(first) && onDot(last) && !sameCell(first, last);
}

export function getCompletedColors(colors, paths) {
  return new Set(colors.filter((c) => isColorComplete(c, paths[c.id])).map((c) => c.id));
}

// Solved = every cell covered and every pair connected.
export function isSolved(puzzle, paths) {
  const filled = Object.values(paths).reduce((sum, p) => sum + p.length, 0);
  if (filled !== puzzle.size * puzzle.size) return false;
  return puzzle.colors.every((c) => isColorComplete(c, paths[c.id]));
}

// One drag step of color `colorId` onto `cell`. Returns null when the move
// is ignored, else { paths, stole } where `stole` means another color's
// path was ripped up to make room (counted as a redraw).
//  - stepping back onto the second-to-last cell retracts the path
//  - only orthogonal single-cell moves extend it
//  - another color's dot is a hard block, and a path can't cross itself
export function stepPath(paths, colorId, cell, dotColorMap, cellOwner) {
  const path = paths[colorId] || [];
  if (path.length === 0) return null;

  const last = path[path.length - 1];
  if (sameCell(last, cell)) return null;

  if (path.length >= 2 && sameCell(path[path.length - 2], cell)) {
    return { paths: { ...paths, [colorId]: path.slice(0, -1) }, stole: false };
  }

  if (!isAdjacent(last, cell)) return null;

  const k = cellKey(cell);
  const dotColor = dotColorMap[k];
  if (dotColor !== undefined && dotColor !== colorId) return null;
  if (path.some((pos) => sameCell(pos, cell))) return null;

  const next = { ...paths, [colorId]: [...path, cell] };
  const owner = cellOwner[k];
  const stole = owner !== undefined && owner !== colorId;
  if (stole) next[owner] = [];
  return { paths: next, stole };
}

export function buildShareText(puzzleNumber, elapsedSeconds, interference) {
  const badge = interference === 0 ? '✨ Clean' : `🔁 ${interference} redraw${interference === 1 ? '' : 's'}`;
  return `Pathways #${puzzleNumber} ⚡\n⏱ ${formatTime(elapsedSeconds)}  •  ${badge}`;
}

// Win-screen rating tier, best first.
export function getRatingLabel(interference, seconds) {
  if (interference === 0 && seconds < 60) return 'Flawless';
  if (interference === 0 && seconds < 180) return 'Clean Run';
  if (interference === 0) return 'No Redraws';
  if (interference <= 2 && seconds < 120) return 'Sharp';
  if (interference <= 2) return 'Solid';
  if (interference <= 5) return 'Got There';
  return 'Determined';
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

// Saved game JSON -> { paths, gameStatus, elapsedSeconds, interference },
// or null if missing, from another day, or not a valid board for `puzzle`
// (corrupt or hand-edited data must never crash the game).
export function parseSavedState(raw, dateKey, puzzle) {
  if (!raw) return null;
  let saved;
  try { saved = JSON.parse(raw); } catch { return null; }
  if (!saved || typeof saved !== 'object' || saved.dateKey !== dateKey) return null;

  const { gameStatus = 'playing', elapsedSeconds = 0, interference = 0 } = saved;
  if (gameStatus !== 'playing' && gameStatus !== 'won') return null;
  if (!isCount(elapsedSeconds) || !isCount(interference)) return null;
  if (!saved.paths || typeof saved.paths !== 'object' || Array.isArray(saved.paths)) return null;

  const paths = emptyPaths(puzzle.colors);
  const covered = new Set();
  for (const [id, path] of Object.entries(saved.paths)) {
    if (!(id in paths) || !Array.isArray(path)) return null;
    for (let i = 0; i < path.length; i++) {
      const pos = path[i];
      const inBounds = Array.isArray(pos) && pos.length === 2
        && pos.every((n) => Number.isInteger(n) && n >= 0 && n < puzzle.size);
      if (!inBounds || covered.has(cellKey(pos))) return null;
      if (i > 0 && !isAdjacent(path[i - 1], pos)) return null;
      covered.add(cellKey(pos));
    }
    paths[id] = path;
  }
  if (gameStatus === 'won' && !isSolved(puzzle, paths)) return null;
  return { paths, gameStatus, elapsedSeconds, interference };
}

// State to start a day with: the validated save, or a fresh board.
export function initialGameState(puzzle, saved) {
  return saved || { paths: emptyPaths(puzzle.colors), gameStatus: 'playing', elapsedSeconds: 0, interference: 0 };
}
