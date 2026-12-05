// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useGameState } from '../src/hooks/useGameState';
import { useStats } from '../src/hooks/useStats';
import { generatePuzzle } from '../scripts/puzzle-generator.mjs';

const GAME_KEY = 'pathways-game-state';
const STATS_KEY = 'pathways-stats';
const solutionPaths = (date) => Object.fromEntries(generatePuzzle(date).solution.map((seg, i) => [i, seg]));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useGameState', () => {
  it('resets to the new day at ET midnight when the tab stays open', () => {
    vi.setSystemTime(new Date('2026-12-05T04:59:00Z')); // 23:59 ET Dec 4
    const { result } = renderHook(() => useGameState());
    expect(result.current.dateKey).toBe('2026-12-04');

    const firstColor = result.current.puzzle.colors[0];
    act(() => result.current.setPaths((p) => ({ ...p, [firstColor.id]: [firstColor.dots[0]] })));
    act(() => { vi.advanceTimersByTime(30000); }); // 23:59:30 ET
    expect(result.current.dateKey).toBe('2026-12-04');
    expect(result.current.elapsedSeconds).toBe(30);

    act(() => { vi.advanceTimersByTime(45000); }); // past midnight
    const s = result.current;
    expect(s.dateKey).toBe('2026-12-05');
    expect(s.puzzleNumber).toBe(132);
    expect(s.gameStatus).toBe('playing');
    expect(s.interference).toBe(0);
    expect(s.elapsedSeconds).toBeLessThan(15);
    expect(Object.values(s.paths).every((p) => p.length === 0)).toBe(true);
    expect(s.puzzle.size).toBe(generatePuzzle('2026-12-05').puzzle.size);
    expect(JSON.parse(localStorage.getItem(GAME_KEY)).dateKey).toBe('2026-12-05');
  });

  it('flags justWon for a live win but not for a restored one', () => {
    vi.setSystemTime(new Date('2026-12-04T15:00:00Z'));
    const paths = solutionPaths('2026-12-04');

    const live = renderHook(() => useGameState());
    act(() => live.result.current.setPaths(paths));
    expect(live.result.current.gameStatus).toBe('won');
    expect(live.result.current.justWon).toBe(true);
    live.unmount();

    const reloaded = renderHook(() => useGameState());
    expect(reloaded.result.current.gameStatus).toBe('won');
    expect(reloaded.result.current.justWon).toBe(false);
    expect(reloaded.result.current.paths).toEqual(paths);
  });

  it('falls back to a fresh game on a corrupt save', () => {
    vi.setSystemTime(new Date('2026-12-04T15:00:00Z'));
    localStorage.setItem(GAME_KEY, JSON.stringify({ dateKey: '2026-12-04', paths: { 0: [[99, 99]] }, gameStatus: 'won' }));
    const { result } = renderHook(() => useGameState());
    expect(result.current.gameStatus).toBe('playing');
    expect(Object.values(result.current.paths).every((p) => p.length === 0)).toBe(true);
  });

  it('never exposes the legacy purple', () => {
    vi.setSystemTime(new Date('2026-12-04T15:00:00Z'));
    for (let d = 0; d < 7; d++) {
      const { result, unmount } = renderHook(() => useGameState());
      expect(result.current.puzzle.colors.some((c) => c.hex === '#a855f7')).toBe(false);
      unmount();
      vi.setSystemTime(new Date(Date.now() + 86400000));
    }
  });
});

describe('useStats', () => {
  it('zeroes and persists a stale streak on load, keeping maxStreak', () => {
    localStorage.setItem(STATS_KEY, JSON.stringify({ gamesPlayed: 9, gamesWon: 9, currentStreak: 5, maxStreak: 7, lastCompletedDate: '2026-12-01' }));
    const { result } = renderHook(() => useStats('2026-12-04'));
    expect(result.current.stats.currentStreak).toBe(0);
    expect(result.current.stats.maxStreak).toBe(7);
    expect(JSON.parse(localStorage.getItem(STATS_KEY)).currentStreak).toBe(0);
  });

  it('keeps a streak from yesterday', () => {
    localStorage.setItem(STATS_KEY, JSON.stringify({ gamesPlayed: 3, gamesWon: 3, currentStreak: 3, maxStreak: 3, lastCompletedDate: '2026-12-03' }));
    const { result } = renderHook(() => useStats('2026-12-04'));
    expect(result.current.stats.currentStreak).toBe(3);
  });
});
