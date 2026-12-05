# Pathways: Daily Flow Puzzle

A daily puzzle game where you connect matching colored dot pairs with a single unbroken line, and fill every cell on the grid doing it.

Part of the [NoodleGames](https://noodlegames.co) family alongside **Knot**, **Hunch**, **Quill**, and more.

---

## How to play

Drag between two dots of the same color to connect them, moving up/down/left/right only. The board isn't solved until **every cell** belongs to a path, not just the pairs that are connected.

- Drag over another color's line and it gets ripped up so you can reroute through that space. Redraw as much as you like.
- There's no submit button: the board solves itself the instant every cell is filled and every pair is connected.
- Resets daily at **midnight ET** (the countdown and an open tab both roll over then).

---

## Scoring

| | |
|---|---|
| **Time** | How long from page load to solving |
| **Redraws** | How many times a color's path got overwritten by another |

---

## Sharing

After a solve you can share your time and redraw count. Once you've finished at least one NoodleGame today, a **Share all completed** button appears in the footer, letting you share every game you've solved today in one message.

---

## Stack

React 19 + Vite · CSS Modules · localStorage · Supabase (leaderboard) · Vitest · GitHub Pages

---

## Puzzles

Puzzles run from **July 27, 2026** through **March 31, 2028** (614 days), stored in `src/data/puzzles.json` keyed by date.

Difficulty follows the day of the week: easiest on Monday, climbing daily, hardest on Sunday, then resetting:

| Day | Grid | Colors |
|---|---|---|
| Monday | 5×5 | 5 |
| Tuesday | 6×6 | 5 |
| Wednesday | 6×6 | 6 |
| Thursday | 7×7 | 6 |
| Friday | 7×7 | 7 |
| Saturday | 8×8 | 7 |
| Sunday | 8×8 | 8 |

Puzzles are generated, not hand-written: `scripts/puzzle-generator.mjs` finds a randomized Hamiltonian path covering the entire grid (a route touching every cell exactly once), then cuts it into contiguous segments. Each segment's two endpoints become a color's dot pair, and the segment itself proves the puzzle is solvable. Output is seeded from the date, so it is deterministic. Purple was dropped from the palette (now white); older stored puzzles still say purple, and the client swaps it to white when it loads them.

`npm run generate-puzzles` appends new dates after the last one in `puzzles.json` (171 days by default, or `-- --to=YYYY-MM-DD`). Existing dates are never rewritten.

---

## Development

```sh
npm install
npm run dev        # local dev server
npm test           # Vitest unit + puzzle data tests
npm run build      # production build to dist/
npm run deploy     # build and publish dist/ to GitHub Pages (gh-pages)
```

Optional: copy `.env.example` to `.env` and set the Supabase URL and anon key to enable the daily leaderboard and profile history. Without them the game runs fully offline.

---

## Project structure

```
src/
  App.jsx              layout, header, shared NoodleGames footer, modals
  hooks/useGameState   today's puzzle, timer, persistence (localStorage)
  hooks/useStats       stats persistence
  lib/game.js          pure rules: date key, ET countdown, path steps, solve check, save validation, share text, rating
  lib/howToPlayExample the How to Play board (tested as a real solve)
  lib/stats.js         pure stats/streak updates
  lib/supabase, auth, history   shared suite clients (Supabase)
  utils/shareAll.js    shared cross-game "Share all completed" (copied verbatim across the suite)
  utils/leaderboard*   shared leaderboard client + Pathways score mapping
  components/          grid, win/stats/how-to-play/leaderboard modals, icons
  data/puzzles.json    one puzzle per date
scripts/
  puzzle-generator.mjs deterministic generator (pure)
  generate-puzzles.mjs CLI that appends dates to puzzles.json
tests/                 Vitest suites, including integrity checks over every shipped puzzle
```
