import { useState, useCallback, useEffect } from 'react';
import { syncStats, mergeStats } from '../lib/statsSync';
import { parseStats, applyWin, expireStreak } from '../lib/stats';

const STATS_KEY = 'pathways-stats';

function loadStats() {
  try { return parseStats(localStorage.getItem(STATS_KEY)); } catch { return parseStats(null); }
}

function saveStats(stats) {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch {}
}

// todayKey is the current ET date key; a streak whose last win is older
// than yesterday is zeroed (and saved) on load and at each day rollover.
export function useStats(todayKey) {
  const [stats, setStats] = useState(loadStats);

  useEffect(() => {
    setStats((prev) => {
      const next = expireStreak(prev, todayKey);
      if (next !== prev) saveStats(next);
      return next;
    });
  }, [todayKey]);

  // Signed in: fold in this game's account history so streaks follow the
  // player across devices (hub STATS_SYNC_DESIGN.md).
  useEffect(() => {
    let live = true;
    syncStats('pathways').then((server) => {
      if (!live || !server) return;
      setStats((prev) => {
        const next = mergeStats(prev, server);
        if (next !== prev) saveStats(next);
        return next;
      });
    });
    return () => { live = false; };
  }, []);

  const recordGame = useCallback((dateKey, elapsedSeconds) => {
    setStats((prev) => {
      const next = applyWin(prev, dateKey, elapsedSeconds);
      if (next !== prev) saveStats(next);
      return next;
    });
  }, []);

  return { stats, recordGame };
}
