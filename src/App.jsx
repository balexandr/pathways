import { useState, useEffect } from 'react';
import { useGameState } from './hooks/useGameState';
import { useStats } from './hooks/useStats';
import PathwayGrid from './components/PathwayGrid';
import WinScreen from './components/WinScreen';
import HowToPlay from './components/HowToPlay';
import StatsScreen from './components/StatsScreen';
import LeaderboardPanel from './components/LeaderboardPanel';
import styles from './App.module.css';
import { GameLogo } from './components/GameLogo';
import { NoodleLogoIcon } from './components/NoodleLogo';
import { recordTodayShare, getCompletedTodayCount, shareAllCompleted, TOTAL_GAMES } from './utils/shareAll';
import { toLeaderboardScore } from './utils/leaderboardScore';
import { fetchTodayBoard, findMyRow, wouldQualify } from './utils/leaderboard';
import { IconCheckmark, IconShare, IconBolt, IconLeaderboard } from './components/Icons';
import { recordHistory } from './lib/history';
import { formatTime } from './lib/game';
import Presence from './components/Presence';
import { haptic } from './utils/haptics';
import BugReport from './components/BugReport';
import { useShareAllCard } from './utils/useShareAllCard';

// Win sheet waits so the board's solve celebration plays first.
const WIN_SHEET_DELAY = 900;

const HOW_TO_PLAY_KEY = 'pathways-how-to-play-seen';

function Logo() {
  return (
    <h1 className={styles.logo}>
      <GameLogo />
      <span className={styles.logoText}>Pathways</span>
    </h1>
  );
}

export default function App() {
  const {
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
  } = useGameState();

  const { stats, recordGame } = useStats(dateKey);

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);
  const [shareAllCount, setShareAllCount] = useState(0);
  const [shareAllCopied, setShareAllCopied] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    try {
      if (!localStorage.getItem(HOW_TO_PLAY_KEY)) setShowHowToPlay(true);
    } catch {}
  }, []);

  const dismissHowToPlay = () => {
    setShowHowToPlay(false);
    try { localStorage.setItem(HOW_TO_PLAY_KEY, '1'); } catch {}
  };

  // A new day's board gets its own win screen.
  useEffect(() => { setWinDismissed(false); }, [dateKey]);

  // One-time win side effects. justWon is only true for a win made in this
  // session, so reloading a solved board doesn't repeat them.
  useEffect(() => {
    if (!justWon) return;
    recordGame(dateKey, elapsedSeconds);
    recordTodayShare('pathways', dateKey, generateShareText());
    recordHistory('pathways', 'won', toLeaderboardScore(elapsedSeconds).scoreDisplay);
    haptic('success');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justWon]);

  // Auto-opens the leaderboard (initials prompt included) a beat after
  // a qualifying win, instead of making the player click "today's
  // leaderboard" to find out they made the cut.
  useEffect(() => {
    if (!justWon) return;
    const t = setTimeout(() => {
      const pending = toLeaderboardScore(elapsedSeconds);
      fetchTodayBoard('pathways', dateKey).then((board) => {
        if (!board.config) return;
        if (findMyRow('pathways', board.rows)) return;
        if (wouldQualify(pending.score, board.rows, board.config)) {
          setShowLeaderboard(true);
        }
      });
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justWon]);

  useEffect(() => {
    setShareAllCount(getCompletedTodayCount(dateKey));
  }, [gameStatus, dateKey]);

  const shareAllCard = useShareAllCard(dateKey, shareAllCount);
  const handleShareAll = async () => {
    if (await shareAllCard.share()) return;
    const outcome = await shareAllCompleted(dateKey);
    if (outcome !== 'copied') return;
    setShareAllCopied(true);
    setTimeout(() => setShareAllCopied(false), 2500);
  };

  const footer = (
    <footer className={styles.footer}>
      <a href="https://noodlegames.co" target="_blank" rel="noopener noreferrer" className={styles.footerLogo}>
        <NoodleLogoIcon size={18} /> NoodleGames
      </a>
      {shareAllCount > 0 && (
        <button
          className={`${styles.footerShareAll} ${shareAllCopied ? styles.copied : ''}`}
          onClick={handleShareAll}
        >
          {shareAllCopied
            ? <><IconCheckmark size={13} /> Copied</>
            : <><IconShare size={13} /> Share all completed ({shareAllCount}/{TOTAL_GAMES})</>}
        </button>
      )}
      <BugReport game="Pathways" />
      <a href="https://noodlegames.co/privacy" target="_blank" rel="noopener noreferrer" className={styles.footerPrivacy}>Privacy Policy</a>
      <span className={styles.footerCopy}>© {currentYear} NoodleGames.co</span>
    </footer>
  );

  if (!initialized) return null;

  if (!puzzle) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}><Logo /></div>
        </header>
        <div className={styles.noPuzzle}>
          <span className={styles.noPuzzleEmoji}><IconBolt size={44} /></span>
          <p>No puzzle for today yet.</p>
          <p className={styles.muted}>Check back tomorrow!</p>
        </div>
        {footer}
      </div>
    );
  }

  const totalPairs = puzzle.colors.length;
  const pairsConnected = completedColors.size;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Logo />
          {puzzleNumber > 0 && <span className={styles.puzzleNumber}>#{puzzleNumber}</span>}
        </div>
        <div className={styles.headerRight}>
          <button className={styles.iconButton} onClick={() => setShowLeaderboard(true)} aria-label="Leaderboard">
            <IconLeaderboard size={20} />
          </button>
          <button className={styles.iconButton} onClick={() => setShowStats(true)} aria-label="Statistics">
            <svg className={styles.statsIcon} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M4 20H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="6" y="11" width="2.8" height="7" rx="1" fill="currentColor" />
              <rect x="10.6" y="7" width="2.8" height="11" rx="1" fill="currentColor" opacity="0.9" />
              <rect x="15.2" y="4" width="2.8" height="14" rx="1" fill="currentColor" opacity="0.8" />
            </svg>
          </button>
          <button className={styles.iconButton} onClick={() => setShowHowToPlay(true)} aria-label="How to play">?</button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.statusBar}>
          <div className={styles.timerBlock}>
            <span className={styles.timerLabel}>Time</span>
            <span className={`${styles.timerValue} ${!timerRunning && gameStatus === 'playing' ? styles.timerPaused : ''}`}>
              {formatTime(elapsedSeconds)}
            </span>
          </div>
          <div className={styles.pairsBlock}>
            <span className={styles.pairsLabel}>Pairs</span>
            <span className={styles.pairsValue}>{pairsConnected}/{totalPairs}</span>
          </div>
        </div>

        <PathwayGrid
          puzzle={puzzle}
          paths={paths}
          dotColorMap={dotColorMap}
          cellOwner={cellOwner}
          completedColors={completedColors}
          gameStatus={gameStatus}
          onPathsChange={setPaths}
          onInterference={recordInterference}
        />

        {gameStatus === 'playing' && (
          <p className={styles.hint}>
            Drag between matching dots to connect them, fill every cell, don't cross your own path
          </p>
        )}
      </main>

      <Presence show={gameStatus === 'won' && !winDismissed} delay={WIN_SHEET_DELAY}>{() => (
        <WinScreen
          puzzle={puzzle}
          puzzleNumber={puzzleNumber}
          elapsedSeconds={elapsedSeconds}
          interference={interference}
          generateShareText={generateShareText}
          stats={stats}
          onDismiss={() => setWinDismissed(true)}
          onViewLeaderboard={() => setShowLeaderboard(true)}
        />
      )}</Presence>

      <Presence show={showHowToPlay}>{() => <HowToPlay onClose={dismissHowToPlay} />}</Presence>
      <Presence show={showStats}>{() => <StatsScreen stats={stats} onClose={() => setShowStats(false)} />}</Presence>
      <Presence show={showLeaderboard}>{() => (
        <LeaderboardPanel
          dateKey={dateKey}
          pendingScore={gameStatus === 'won' ? toLeaderboardScore(elapsedSeconds) : null}
          onClose={() => setShowLeaderboard(false)}
        />
      )}</Presence>

      {footer}
    </div>
  );
}
