// Integrity checks over every shipped puzzle in src/data/puzzles.json.
import { describe, it, expect } from 'vitest';
import puzzles from '../src/data/puzzles.json';
import { EPOCH, PALETTE, difficultyForDate, generatePuzzle } from '../scripts/puzzle-generator.mjs';
import { isSolved, remapLegacyColors, LEGACY_COLOR_REMAP } from '../src/lib/game';

const dates = Object.keys(puzzles).sort();

// What the client actually renders: stored data with legacy colors swapped.
const shown = (date) => remapLegacyColors(puzzles[date]);

describe('palette', () => {
  it('has no purple, and every legacy remap target is a palette color', () => {
    expect(PALETTE.some((p) => /purple|violet|indigo/.test(p.name) || p.hex === '#a855f7')).toBe(false);
    expect(new Set(PALETTE.map((p) => p.hex)).size).toBe(PALETTE.length);
    for (const target of Object.values(LEGACY_COLOR_REMAP)) {
      expect(PALETTE).toContainEqual(target);
    }
  });

  it('no rendered puzzle shows purple', () => {
    for (const date of dates) {
      expect(shown(date).colors.some((c) => c.hex === '#a855f7'), date).toBe(false);
    }
  });
});

describe('puzzles.json', () => {
  it('covers every day from the epoch with no gaps', () => {
    expect(dates[0]).toBe(EPOCH);
    for (let i = 1; i < dates.length; i++) {
      const prev = new Date(`${dates[i - 1]}T00:00:00Z`);
      prev.setUTCDate(prev.getUTCDate() + 1);
      expect(dates[i]).toBe(prev.toISOString().slice(0, 10));
    }
  });

  it('has a well-formed puzzle matching the weekday difficulty for every date', () => {
    const paletteHex = new Map(PALETTE.map((p) => [p.name, p.hex]));
    for (const date of dates) {
      const { size, colors } = shown(date);
      const want = difficultyForDate(date);
      expect(size, date).toBe(want.size);
      expect(colors.length, date).toBe(want.colors);

      const seen = new Set();
      colors.forEach((color, i) => {
        expect(color.id, date).toBe(i);
        expect(paletteHex.get(color.name), date).toBe(color.hex);
        expect(color.dots.length, date).toBe(2);
        for (const [r, c] of color.dots) {
          expect(r >= 0 && r < size && c >= 0 && c < size, date).toBe(true);
          seen.add(`${r},${c}`);
        }
      });
      expect(seen.size, `${date} dots overlap`).toBe(colors.length * 2);
      expect(new Set(colors.map((c) => c.name)).size, `${date} repeated color`).toBe(colors.length);
    }
  });

  it('is reproduced exactly by the generator, whose solution is a valid solve', () => {
    for (const date of dates) {
      const { puzzle, solution } = generatePuzzle(date);
      expect(puzzle, date).toEqual(shown(date));

      // Every step of the solution is orthogonal, paths are disjoint, and
      // the game's own win check accepts it.
      const paths = Object.fromEntries(solution.map((seg, i) => [i, seg]));
      for (const seg of solution) {
        for (let i = 1; i < seg.length; i++) {
          const d = Math.abs(seg[i][0] - seg[i - 1][0]) + Math.abs(seg[i][1] - seg[i - 1][1]);
          expect(d, date).toBe(1);
        }
      }
      const cells = new Set(solution.flat().map(([r, c]) => `${r},${c}`));
      expect(cells.size, date).toBe(puzzle.size * puzzle.size);
      expect(isSolved(puzzle, paths), date).toBe(true);
    }
  });
});
