import { describe, it, expect } from 'vitest';
import { defaultStats, parseStats, isConsecutiveDay, applyWin, expireStreak } from '../src/lib/stats';

describe('parseStats', () => {
  it('falls back to defaults for missing or corrupt data', () => {
    expect(parseStats(null)).toEqual(defaultStats());
    expect(parseStats('{bad')).toEqual(defaultStats());
  });
  it('fills missing fields from defaults', () => {
    expect(parseStats('{"gamesPlayed":4}')).toEqual({ ...defaultStats(), gamesPlayed: 4 });
  });
  it('replaces malformed fields with defaults', () => {
    const raw = JSON.stringify({ gamesPlayed: '4', gamesWon: -1, currentStreak: 2, bestTime: 'x', totalTime: null, lastCompletedDate: 42 });
    expect(parseStats(raw)).toEqual({ ...defaultStats(), currentStreak: 2 });
    expect(parseStats('null')).toEqual(defaultStats());
    expect(parseStats('[1]')).toEqual(defaultStats());
  });
});

describe('isConsecutiveDay', () => {
  it('detects one-day gaps, including across month and DST boundaries', () => {
    expect(isConsecutiveDay('2026-07-31', '2026-08-01')).toBe(true);
    expect(isConsecutiveDay('2026-11-01', '2026-11-02')).toBe(true);
    expect(isConsecutiveDay('2026-08-01', '2026-08-03')).toBe(false);
    expect(isConsecutiveDay('2026-08-01', '2026-08-01')).toBe(false);
    expect(isConsecutiveDay(null, '2026-08-01')).toBe(false);
  });
});

describe('applyWin', () => {
  it('records a first win', () => {
    expect(applyWin(defaultStats(), '2026-08-01', 90)).toEqual({
      gamesPlayed: 1, gamesWon: 1, currentStreak: 1, maxStreak: 1,
      bestTime: 90, totalTime: 90, lastCompletedDate: '2026-08-01',
    });
  });

  it('extends the streak on consecutive days and keeps the best time', () => {
    let s = applyWin(defaultStats(), '2026-08-01', 90);
    s = applyWin(s, '2026-08-02', 120);
    expect(s).toMatchObject({ gamesPlayed: 2, currentStreak: 2, maxStreak: 2, bestTime: 90, totalTime: 210 });
    s = applyWin(s, '2026-08-03', 45);
    expect(s).toMatchObject({ currentStreak: 3, maxStreak: 3, bestTime: 45 });
  });

  it('resets the streak after a missed day but keeps the max', () => {
    let s = applyWin(defaultStats(), '2026-08-01', 60);
    s = applyWin(s, '2026-08-02', 60);
    s = applyWin(s, '2026-08-05', 60);
    expect(s).toMatchObject({ currentStreak: 1, maxStreak: 2 });
  });

  it('ignores a second win on the same day', () => {
    const s = applyWin(defaultStats(), '2026-08-01', 60);
    expect(applyWin(s, '2026-08-01', 10)).toBe(s);
  });

  it('does not mutate the previous stats', () => {
    const prev = defaultStats();
    applyWin(prev, '2026-08-01', 60);
    expect(prev).toEqual(defaultStats());
  });
});

describe('expireStreak', () => {
  const s = { ...defaultStats(), gamesPlayed: 5, currentStreak: 4, maxStreak: 6, lastCompletedDate: '2026-08-10' };

  it('keeps a streak whose last win was today or yesterday', () => {
    expect(expireStreak(s, '2026-08-10')).toBe(s);
    expect(expireStreak(s, '2026-08-11')).toBe(s);
  });

  it('zeroes a stale streak but keeps maxStreak and everything else', () => {
    expect(expireStreak(s, '2026-08-12')).toEqual({ ...s, currentStreak: 0 });
  });

  it('is a no-op when the streak is already 0', () => {
    const zero = { ...s, currentStreak: 0 };
    expect(expireStreak(zero, '2026-09-01')).toBe(zero);
  });

  it('a win after an expired streak starts again at 1', () => {
    const expired = expireStreak(s, '2026-08-15');
    expect(applyWin(expired, '2026-08-15', 30)).toMatchObject({ currentStreak: 1, maxStreak: 6 });
  });
});
