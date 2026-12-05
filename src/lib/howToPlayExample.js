// The solved 3x3 board shown in How to Play. Kept as real puzzle data so
// tests can replay it through the game's own rules (tests/howToPlay.test.js).
export const HOW_TO_PLAY_EXAMPLE = {
  puzzle: {
    size: 3,
    colors: [
      { id: 0, hex: '#3b82f6', dots: [[0, 0], [2, 2]] },
      { id: 1, hex: '#f97316', dots: [[1, 0], [2, 0]] },
    ],
  },
  solution: {
    0: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
    1: [[1, 0], [1, 1], [2, 1], [2, 0]],
  },
};
