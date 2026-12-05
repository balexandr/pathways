// Pure stats bookkeeping. Persistence lives in hooks/useStats.js.

export function defaultStats() {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    maxStreak: 0,
    bestTime: null,
    totalTime: 0,
    lastCompletedDate: null,
  };
}

const isCount = (n) => Number.isInteger(n) && n >= 0;
const isDateKey = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

// Saved stats JSON -> stats. Any missing or malformed field falls back to
// its default, so corrupt storage can't poison the UI.
export function parseStats(raw) {
  const stats = defaultStats();
  let saved;
  try { saved = JSON.parse(raw); } catch { return stats; }
  if (!saved || typeof saved !== 'object') return stats;
  for (const k of ['gamesPlayed', 'gamesWon', 'currentStreak', 'maxStreak', 'totalTime']) {
    if (isCount(saved[k])) stats[k] = saved[k];
  }
  if (isCount(saved.bestTime)) stats.bestTime = saved.bestTime;
  if (isDateKey(saved.lastCompletedDate)) stats.lastCompletedDate = saved.lastCompletedDate;
  return stats;
}

// A streak is only alive if the last win was today or yesterday (ET date
// keys). Otherwise the current streak is really 0; maxStreak is kept.
export function expireStreak(stats, todayKey) {
  const { lastCompletedDate: last, currentStreak } = stats;
  if (currentStreak === 0 || last === todayKey || isConsecutiveDay(last, todayKey)) return stats;
  return { ...stats, currentStreak: 0 };
}

// True when two YYYY-MM-DD keys are exactly one day apart.
export function isConsecutiveDay(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const diff = Math.abs(new Date(dateB) - new Date(dateA));
  return diff >= 86400000 && diff < 172800000;
}

// Stats after a win on dateKey. Returns prev unchanged if that day is
// already recorded, so a reload can never double-count.
export function applyWin(prev, dateKey, elapsedSeconds) {
  if (prev.lastCompletedDate === dateKey) return prev;
  const continues = isConsecutiveDay(prev.lastCompletedDate, dateKey) || prev.gamesPlayed === 0;
  const currentStreak = continues ? prev.currentStreak + 1 : 1;
  return {
    ...prev,
    gamesPlayed: prev.gamesPlayed + 1,
    gamesWon: prev.gamesWon + 1,
    totalTime: prev.totalTime + elapsedSeconds,
    lastCompletedDate: dateKey,
    bestTime: prev.bestTime === null || elapsedSeconds < prev.bestTime ? elapsedSeconds : prev.bestTime,
    currentStreak,
    maxStreak: Math.max(prev.maxStreak, currentStreak),
  };
}
