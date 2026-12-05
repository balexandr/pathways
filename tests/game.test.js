import { describe, it, expect } from 'vitest';
import {
  EPOCH,
  getTodayKey,
  getPuzzleNumber,
  cellKey,
  formatTime,
  emptyPaths,
  buildDotColorMap,
  buildCellOwner,
  isColorComplete,
  getCompletedColors,
  isSolved,
  stepPath,
  buildShareText,
  getRatingLabel,
  parseSavedState,
  initialGameState,
  msUntilNextEtMidnight,
  remapLegacyColors,
  formatTotalTime,
} from '../src/lib/game';
import { EPOCH as GENERATOR_EPOCH } from '../scripts/puzzle-generator.mjs';

// 3x3 puzzle: blue (0) along the top and right edge, orange (1) looping
// through the bottom-left 2x2.
const PUZZLE = {
  size: 3,
  colors: [
    { id: 0, dots: [[0, 0], [2, 2]] },
    { id: 1, dots: [[1, 0], [1, 1]] },
  ],
};
const BLUE_PATH = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]];
const FULL = { 0: BLUE_PATH, 1: [[1, 0], [2, 0], [2, 1], [1, 1]] };

describe('dates', () => {
  it('uses Eastern time for the daily key', () => {
    // 03:00 UTC on Aug 1 is still Jul 31 in New York (EDT, UTC-4).
    expect(getTodayKey(new Date('2026-08-01T03:00:00Z'))).toBe('2026-07-31');
    expect(getTodayKey(new Date('2026-08-01T04:00:00Z'))).toBe('2026-08-01');
    // Winter (EST, UTC-5).
    expect(getTodayKey(new Date('2027-01-01T04:59:00Z'))).toBe('2026-12-31');
    expect(getTodayKey(new Date('2027-01-01T05:00:00Z'))).toBe('2027-01-01');
  });

  it('numbers puzzles from 1 on the epoch, across DST changes', () => {
    expect(EPOCH).toBe(GENERATOR_EPOCH);
    expect(getPuzzleNumber(EPOCH)).toBe(1);
    expect(getPuzzleNumber('2026-07-28')).toBe(2);
    expect(getPuzzleNumber('2026-12-04')).toBe(131);
    expect(getPuzzleNumber('2027-03-15')).toBe(232);
  });
});

describe('formatTime', () => {
  it('pads minutes and seconds', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65)).toBe('01:05');
    expect(formatTime(3600)).toBe('60:00');
  });
});

describe('board helpers', () => {
  it('builds empty paths, dot map and owner map', () => {
    expect(emptyPaths(PUZZLE.colors)).toEqual({ 0: [], 1: [] });
    expect(buildDotColorMap(PUZZLE.colors)).toEqual({ '0,0': 0, '2,2': 0, '1,0': 1, '1,1': 1 });
    expect(buildCellOwner({ 0: [[0, 0], [0, 1]], 1: [[1, 0]] })).toEqual({ '0,0': 0, '0,1': 0, '1,0': 1 });
    expect(cellKey([3, 4])).toBe('3,4');
  });
});

describe('isColorComplete', () => {
  const color = PUZZLE.colors[0];
  it('needs both dots as endpoints, in either direction', () => {
    expect(isColorComplete(color, BLUE_PATH)).toBe(true);
    expect(isColorComplete(color, [...BLUE_PATH].reverse())).toBe(true);
  });
  it('rejects short, missing, or one-ended paths', () => {
    expect(isColorComplete(color, undefined)).toBe(false);
    expect(isColorComplete(color, [[0, 0]])).toBe(false);
    expect(isColorComplete(color, [[0, 0], [0, 1]])).toBe(false);
    expect(isColorComplete(color, [[0, 0], [0, 1], [0, 0]])).toBe(false);
  });
});

describe('isSolved', () => {
  it('is true only when every pair connects and every cell is filled', () => {
    expect(isSolved(PUZZLE, FULL)).toBe(true);
    expect(getCompletedColors(PUZZLE.colors, FULL)).toEqual(new Set([0, 1]));
  });
  it('is false with all pairs connected but a cell left empty', () => {
    const partial = { 0: BLUE_PATH, 1: [[1, 0], [1, 1]] }; // (2,0), (2,1) empty
    expect(getCompletedColors(PUZZLE.colors, partial).size).toBe(2);
    expect(isSolved(PUZZLE, partial)).toBe(false);
  });
  it('is false with every cell filled but a pair unconnected', () => {
    const paths = { 0: BLUE_PATH, 1: [[2, 0], [1, 0], [1, 1], [2, 1]] }; // orange starts off-dot
    expect(isSolved(PUZZLE, paths)).toBe(false);
  });
});

describe('stepPath', () => {
  const dots = buildDotColorMap(PUZZLE.colors);
  const step = (paths, colorId, cell) => stepPath(paths, colorId, cell, dots, buildCellOwner(paths));

  it('extends to an adjacent empty cell', () => {
    const r = step({ 0: [[0, 0]], 1: [] }, 0, [0, 1]);
    expect(r).toEqual({ paths: { 0: [[0, 0], [0, 1]], 1: [] }, stole: false });
  });

  it('ignores moves when the color has not started a path', () => {
    expect(step({ 0: [], 1: [] }, 0, [0, 1])).toBeNull();
  });

  it('ignores staying put, diagonal, and non-adjacent moves', () => {
    const paths = { 0: [[0, 0]], 1: [] };
    expect(step(paths, 0, [0, 0])).toBeNull();
    expect(step(paths, 0, [1, 1])).toBeNull();
    expect(step(paths, 0, [0, 2])).toBeNull();
  });

  it('retracts when stepping back onto the previous cell', () => {
    const r = step({ 0: [[0, 0], [0, 1], [0, 2]], 1: [] }, 0, [0, 1]);
    expect(r).toEqual({ paths: { 0: [[0, 0], [0, 1]], 1: [] }, stole: false });
  });

  it("is blocked by another color's dot", () => {
    expect(step({ 0: [[0, 0]], 1: [] }, 0, [1, 0])).toBeNull();
  });

  it('cannot cross its own path', () => {
    const paths = { 0: [[0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [1, 1]], 1: [] };
    expect(step(paths, 0, [0, 1])).toBeNull();
  });

  it("can enter its own matching dot", () => {
    const r = step({ 0: [[0, 0], [0, 1], [0, 2], [1, 2]], 1: [] }, 0, [2, 2]);
    expect(r.paths[0].at(-1)).toEqual([2, 2]);
  });

  it("rips up another color's whole path and flags a redraw", () => {
    const paths = { 0: [[0, 0], [0, 1], [0, 2]], 1: [[1, 1], [1, 2]] };
    const r = step(paths, 0, [1, 2]);
    expect(r.stole).toBe(true);
    expect(r.paths).toEqual({ 0: [[0, 0], [0, 1], [0, 2], [1, 2]], 1: [] });
  });
});

describe('buildShareText', () => {
  it('shows a clean badge with zero redraws', () => {
    expect(buildShareText(12, 75, 0)).toBe('Pathways #12 ⚡\n⏱ 01:15  •  ✨ Clean');
  });
  it('pluralizes redraws', () => {
    expect(buildShareText(3, 9, 1)).toBe('Pathways #3 ⚡\n⏱ 00:09  •  🔁 1 redraw');
    expect(buildShareText(3, 9, 4)).toBe('Pathways #3 ⚡\n⏱ 00:09  •  🔁 4 redraws');
  });
});

describe('getRatingLabel', () => {
  it.each([
    [0, 59, 'Flawless'],
    [0, 60, 'Clean Run'],
    [0, 179, 'Clean Run'],
    [0, 180, 'No Redraws'],
    [1, 119, 'Sharp'],
    [2, 120, 'Solid'],
    [3, 10, 'Got There'],
    [5, 999, 'Got There'],
    [6, 10, 'Determined'],
  ])('%i redraws in %is is %s', (redraws, secs, label) => {
    expect(getRatingLabel(redraws, secs)).toBe(label);
  });
});

describe('parseSavedState', () => {
  const DAY = '2026-08-01';
  const save = (over) => JSON.stringify({ dateKey: DAY, paths: { 0: [], 1: [] }, gameStatus: 'playing', elapsedSeconds: 5, interference: 0, ...over });

  it("returns today's valid saved state", () => {
    expect(parseSavedState(save({ paths: FULL, gameStatus: 'won' }), DAY, PUZZLE))
      .toEqual({ paths: FULL, gameStatus: 'won', elapsedSeconds: 5, interference: 0 });
  });

  it('fills defaults and missing color keys from older saves', () => {
    const raw = JSON.stringify({ dateKey: DAY, paths: { 0: [[0, 0]] } });
    expect(parseSavedState(raw, DAY, PUZZLE))
      .toEqual({ paths: { 0: [[0, 0]], 1: [] }, gameStatus: 'playing', elapsedSeconds: 0, interference: 0 });
  });

  it('drops other days, empty, and unparseable data', () => {
    expect(parseSavedState(save({ dateKey: '2026-07-31' }), DAY, PUZZLE)).toBeNull();
    expect(parseSavedState(null, DAY, PUZZLE)).toBeNull();
    expect(parseSavedState('null', DAY, PUZZLE)).toBeNull();
    expect(parseSavedState('"str"', DAY, PUZZLE)).toBeNull();
    expect(parseSavedState('{oops', DAY, PUZZLE)).toBeNull();
  });

  it.each([
    ['bad status', { gameStatus: 'lost' }],
    ['negative time', { elapsedSeconds: -1 }],
    ['string time', { elapsedSeconds: '5' }],
    ['fractional redraws', { interference: 1.5 }],
    ['paths not an object', { paths: [] }],
    ['missing paths', { paths: null }],
    ['unknown color', { paths: { 7: [] } }],
    ['path not an array', { paths: { 0: 'x' } }],
    ['cell out of bounds', { paths: { 0: [[0, 3]] } }],
    ['malformed cell', { paths: { 0: [[0]] } }],
    ['non-adjacent step', { paths: { 0: [[0, 0], [2, 2]] } }],
    ['overlapping paths', { paths: { 0: [[0, 0], [0, 1]], 1: [[0, 1]] } }],
    ['won but unsolved', { gameStatus: 'won' }],
  ])('rejects %s', (_, over) => {
    expect(parseSavedState(save(over), DAY, PUZZLE)).toBeNull();
  });
});

describe('initialGameState', () => {
  it('starts fresh without a save', () => {
    expect(initialGameState(PUZZLE, null))
      .toEqual({ paths: { 0: [], 1: [] }, gameStatus: 'playing', elapsedSeconds: 0, interference: 0 });
  });
  it('uses the save when present', () => {
    const saved = { paths: FULL, gameStatus: 'won', elapsedSeconds: 9, interference: 1 };
    expect(initialGameState(PUZZLE, saved)).toBe(saved);
  });
});

describe('msUntilNextEtMidnight', () => {
  const nextUnlock = (iso) => {
    const now = new Date(iso);
    return new Date(now.getTime() + msUntilNextEtMidnight(now)).toISOString();
  };
  const H = 3600000;

  it('targets midnight ET in winter (UTC-5) and summer (UTC-4)', () => {
    expect(nextUnlock('2026-12-04T22:00:00Z')).toBe('2026-12-05T05:00:00.000Z');
    expect(nextUnlock('2026-08-01T12:00:00Z')).toBe('2026-08-02T04:00:00.000Z');
  });

  it('is independent of the viewer timezone (same instant, same answer)', () => {
    // 23:30 local in Los Angeles is already 02:30 in New York.
    const now = new Date('2026-12-05T07:30:00Z');
    expect(msUntilNextEtMidnight(now)).toBe(21.5 * H);
    expect(nextUnlock('2026-12-05T07:30:00Z')).toBe('2026-12-06T05:00:00.000Z');
  });

  it('handles the spring-forward day (23h long)', () => {
    expect(nextUnlock('2027-03-14T04:59:00Z')).toBe('2027-03-14T05:00:00.000Z');
    expect(msUntilNextEtMidnight(new Date('2027-03-14T05:00:00Z'))).toBe(23 * H);
  });

  it('handles the fall-back day (25h long)', () => {
    expect(nextUnlock('2026-10-31T23:00:00Z')).toBe('2026-11-01T04:00:00.000Z');
    expect(msUntilNextEtMidnight(new Date('2026-11-01T04:00:00Z'))).toBe(25 * H);
  });

  it('is always positive and at most 25h', () => {
    for (let t = Date.UTC(2026, 9, 30); t < Date.UTC(2026, 10, 3); t += 17 * 60000) {
      const ms = msUntilNextEtMidnight(new Date(t));
      expect(ms).toBeGreaterThan(0);
      expect(ms).toBeLessThanOrEqual(25 * H);
    }
  });
});

describe('remapLegacyColors', () => {
  it('swaps stored purple for white, keeping ids and dots', () => {
    const p = { size: 5, colors: [{ id: 0, name: 'purple', hex: '#a855f7', dots: [[0, 0], [1, 1]] }, { id: 1, name: 'red', hex: '#f43f5e', dots: [] }] };
    const out = remapLegacyColors(p);
    expect(out.colors[0]).toEqual({ id: 0, name: 'white', hex: '#e2e8f0', dots: [[0, 0], [1, 1]] });
    expect(out.colors[1]).toBe(p.colors[1]);
    expect(p.colors[0].hex).toBe('#a855f7');
    expect(remapLegacyColors(null)).toBeNull();
  });
});

describe('formatTotalTime', () => {
  it('uses mm:ss under an hour, hours and minutes above', () => {
    expect(formatTotalTime(0)).toBe('00:00');
    expect(formatTotalTime(3599)).toBe('59:59');
    expect(formatTotalTime(3600)).toBe('1h 00m');
    expect(formatTotalTime(7505)).toBe('2h 05m');
  });
});
