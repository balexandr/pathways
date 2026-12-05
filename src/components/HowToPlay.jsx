import Tutorial from './Tutorial';
import styles from './HowToPlay.module.css';

// 3x3 demo boards. Cell centers in a 140px box (44px cells, 4px gap).
const BLUE = '#3b82f6';
const ORANGE = '#f97316';
const C = [22, 70, 118];
const pts = (cells) => cells.map(([r, c]) => `${C[c]},${C[r]}`).join(' ');

function Board({ fills = {}, dots, lines, pulse = [] }) {
  return (
    <div className={styles.board}>
      {Array.from({ length: 9 }, (_, i) => {
        const key = `${Math.floor(i / 3)},${i % 3}`;
        const fill = fills[key];
        return (
          <span
            key={key}
            className={`${styles.cell} ${fill ? fill.cls : ''} ${pulse.includes(key) ? styles.pulse : ''}`}
            style={fill ? { '--c': fill.color, '--d': fill.delay } : undefined}
          />
        );
      })}
      <svg className={styles.svg} viewBox="0 0 140 140" aria-hidden="true">{lines}</svg>
      {dots.map(([r, c, color]) => (
        <span key={`${r}${c}`} className={styles.dot} style={{ left: C[c], top: C[r], '--c': color }} />
      ))}
    </div>
  );
}

const fillPath = (cells, color, start, step, cls) =>
  Object.fromEntries(cells.map(([r, c], i) => [`${r},${c}`, { color, cls, delay: `${start + i * step}s` }]));

const bluePath = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]];
const orangeLong = [[1, 0], [1, 1], [2, 1], [2, 0]];

function Connect() {
  const fills = { ...fillPath(bluePath, BLUE, 0.2, 0.22, styles.fillLoop), ...fillPath(orangeLong, ORANGE, 1.5, 0.22, styles.fillLoop) };
  return (
    <Board
      fills={fills}
      dots={[[0, 0, BLUE], [2, 2, BLUE], [1, 0, ORANGE], [2, 0, ORANGE]]}
      lines={<>
        <polyline points={pts(bluePath)} pathLength="1" className={`${styles.line} ${styles.drawA}`} style={{ stroke: BLUE }} />
        <polyline points={pts(orangeLong)} pathLength="1" className={`${styles.line} ${styles.drawB}`} style={{ stroke: ORANGE }} />
      </>}
    />
  );
}

function FillEvery() {
  const fills = {
    ...fillPath(bluePath, BLUE, 0, 0, ''),
    '1,0': { color: ORANGE, cls: '', delay: '0s' },
    '2,0': { color: ORANGE, cls: '', delay: '0s' },
    '1,1': { color: ORANGE, cls: styles.fillLate, delay: '0s' },
    '2,1': { color: ORANGE, cls: styles.fillLate, delay: '0.15s' },
  };
  return (
    <Board
      fills={fills}
      pulse={['1,1', '2,1']}
      dots={[[0, 0, BLUE], [2, 2, BLUE], [1, 0, ORANGE], [2, 0, ORANGE]]}
      lines={<>
        <polyline points={pts(bluePath)} className={styles.line} style={{ stroke: BLUE }} />
        <polyline points={pts([[1, 0], [2, 0]])} className={`${styles.line} ${styles.shortcut}`} style={{ stroke: ORANGE }} />
        <polyline points={pts(orangeLong)} pathLength="1" className={`${styles.line} ${styles.reroute}`} style={{ stroke: ORANGE }} />
      </>}
    />
  );
}

function NoCross() {
  return (
    <Board
      dots={[[1, 0, BLUE], [1, 2, BLUE], [0, 1, ORANGE], [2, 1, ORANGE]]}
      lines={<>
        <polyline points={pts([[1, 0], [1, 2]])} className={`${styles.line} ${styles.ripped}`} style={{ stroke: BLUE }} />
        <polyline points={pts([[0, 1], [2, 1]])} pathLength="1" className={`${styles.line} ${styles.cutter}`} style={{ stroke: ORANGE }} />
      </>}
    />
  );
}

export default function HowToPlay({ onClose }) {
  const cards = [
    { demo: <Connect />, title: 'Connect the pairs', text: 'Drag each dot to its match.' },
    { demo: <FillEvery />, title: 'Fill every cell', text: "Connected isn't enough. Cover the whole board." },
    { demo: <NoCross />, title: 'No crossings', text: 'Draw over a line to reroute it. It solves itself.' },
  ];
  return <Tutorial cards={cards} onClose={onClose} />;
}
