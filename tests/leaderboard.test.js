import { describe, it, expect } from 'vitest';
import { sortRows, wouldQualify, LEADERBOARD_SIZE } from '../src/utils/leaderboard';
import { toLeaderboardScore } from '../src/utils/leaderboardScore';

const ASC = { sort_direction: 'asc', tiebreak_direction: null };

describe('toLeaderboardScore', () => {
  it('scores by seconds with an mm:ss display', () => {
    expect(toLeaderboardScore(125)).toEqual({ score: 125, tiebreak: null, scoreDisplay: '02:05' });
  });
});

describe('leaderboard ordering (Pathways sorts ascending by time)', () => {
  it('sorts fastest first without mutating input', () => {
    const rows = [{ score: 90 }, { score: 30 }, { score: 60 }];
    expect(sortRows(rows, ASC).map((r) => r.score)).toEqual([30, 60, 90]);
    expect(rows[0].score).toBe(90);
  });

  it('qualifies while the board has room or the time beats a slot', () => {
    expect(LEADERBOARD_SIZE).toBe(3);
    expect(wouldQualify(500, [{ score: 1 }], ASC)).toBe(true);
    const full = [{ score: 30 }, { score: 60 }, { score: 90 }];
    expect(wouldQualify(80, full, ASC)).toBe(true);
    expect(wouldQualify(100, full, ASC)).toBe(false);
  });
});
