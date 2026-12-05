import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import puzzles from '../data/puzzles.json';
import {
  getTodayKey,
  getPuzzleNumber,
  remapLegacyColors,
  emptyPaths,
  buildDotColorMap,
  buildCellOwner,
  getCompletedColors,
  isSolved,
  buildShareText,
  parseSavedState,
  initialGameState,
} from '../lib/game';

const STORAGE_KEY = 'pathways-game-state';
const ROLLOVER_CHECK_MS = 15000;

function loadState(dateKey, puzzle) {
  try { return parseSavedState(localStorage.getItem(STORAGE_KEY), dateKey, puzzle); } catch { return null; }
}

function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

export function useGameState() {
  // liveKey tracks the real ET date; dateKey is the day the board on screen
  // belongs to. They differ only for the instant between midnight and the
  // load effect below swapping in the new day's board.
  const [liveKey, setLiveKey] = useState(getTodayKey);
  const [dateKey, setDateKey] = useState(liveKey);
  const puzzle = useMemo(() => remapLegacyColors(puzzles[dateKey] || null), [dateKey]);
  const puzzleNumber = getPuzzleNumber(dateKey);

  const [paths, setPathsState] = useState(() => (puzzle ? emptyPaths(puzzle.colors) : {}));
  const [gameStatus, setGameStatus] = useState('playing');
  const [interference, setInterference] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [initialized, setInitialized] = useState(false);
  // True only when the win happened in this session (not restored from a
  // save), so one-time win side effects don't repeat on reload.
  const [justWon, setJustWon] = useState(false);

  const timerRef = useRef(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    const id = setInterval(() => setLiveKey(getTodayKey()), ROLLOVER_CHECK_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [timerRunning]);

  // Load the day's board (its save, or fresh) on mount and at each rollover.
  useEffect(() => {
    const dayPuzzle = remapLegacyColors(puzzles[liveKey] || null);
    setDateKey(liveKey);
    setJustWon(false);
    if (!dayPuzzle) {
      setTimerRunning(false);
      setInitialized(true);
      return;
    }
    const state = initialGameState(dayPuzzle, loadState(liveKey, dayPuzzle));
    setPathsState(state.paths);
    setGameStatus(state.gameStatus);
    setInterference(state.interference);
    elapsedRef.current = state.elapsedSeconds;
    setElapsedSeconds(state.elapsedSeconds);
    setTimerRunning(state.gameStatus === 'playing');
    setInitialized(true);
  }, [liveKey]);

  useEffect(() => {
    if (!initialized || !puzzle) return;
    saveState({ dateKey, paths, gameStatus, elapsedSeconds, interference });
  }, [dateKey, paths, gameStatus, elapsedSeconds, interference, initialized]);

  const dotColorMap = useMemo(() => (puzzle ? buildDotColorMap(puzzle.colors) : {}), [puzzle]);
  const cellOwner = useMemo(() => buildCellOwner(paths), [paths]);
  const completedColors = useMemo(
    () => (puzzle ? getCompletedColors(puzzle.colors, paths) : new Set()),
    [puzzle, paths]
  );
  const won = useMemo(() => !!puzzle && isSolved(puzzle, paths), [puzzle, paths]);

  useEffect(() => {
    if (won && gameStatus === 'playing') {
      setGameStatus('won');
      setTimerRunning(false);
      setJustWon(true);
    }
  }, [won, gameStatus]);

  const setPaths = useCallback((updater) => {
    if (gameStatus !== 'playing') return;
    setPathsState((prev) => (typeof updater === 'function' ? updater(prev) : updater));
  }, [gameStatus]);

  // Counts each time a drag rips up another color's path (the "redraws"
  // stat; zero earns the share card's "Clean" badge).
  const recordInterference = useCallback(() => {
    setInterference((n) => n + 1);
  }, []);

  const generateShareText = useCallback(
    () => (puzzle ? buildShareText(puzzleNumber, elapsedSeconds, interference) : ''),
    [puzzle, elapsedSeconds, interference, puzzleNumber]
  );

  return {
    puzzle,
    dateKey,
    puzzleNumber,
    initialized,
    paths,
    setPaths,
    dotColorMap,
    cellOwner,
    completedColors,
    interference,
    recordInterference,
    gameStatus,
    justWon,
    elapsedSeconds,
    timerRunning,
    generateShareText,
  };
}
