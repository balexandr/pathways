import { describe, it, expect } from 'vitest';
import { HOW_TO_PLAY_EXAMPLE } from '../src/lib/howToPlayExample';
import { emptyPaths, buildDotColorMap, buildCellOwner, stepPath, isSolved } from '../src/lib/game';

describe('How to Play solved example', () => {
  it('is a genuine solve when drawn with the game rules', () => {
    const { puzzle, solution } = HOW_TO_PLAY_EXAMPLE;
    const dots = buildDotColorMap(puzzle.colors);
    let paths = emptyPaths(puzzle.colors);
    let redraws = 0;
    for (const color of puzzle.colors) {
      const [start, ...rest] = solution[color.id];
      expect(dots[`${start[0]},${start[1]}`]).toBe(color.id); // starts on its own dot
      paths = { ...paths, [color.id]: [start] };
      for (const cell of rest) {
        const r = stepPath(paths, color.id, cell, dots, buildCellOwner(paths));
        expect(r, `step to ${cell}`).not.toBeNull();
        if (r.stole) redraws++;
        paths = r.paths;
      }
    }
    expect(redraws).toBe(0);
    expect(paths).toEqual(solution);
    expect(isSolved(puzzle, paths)).toBe(true);
  });
});
