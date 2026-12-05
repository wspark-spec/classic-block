export const SIZE = 8;

const rect = (h, w) => {
  const cells = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells.push([r, c]);
  return cells;
};

// Rotate 90deg clockwise and normalize to top-left origin.
const rot = (cells) => {
  const t = cells.map(([r, c]) => [c, -r]);
  const mr = Math.min(...t.map((p) => p[0]));
  const mc = Math.min(...t.map((p) => p[1]));
  return t.map(([r, c]) => [r - mr, c - mc]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

const rotations = (id, cells, n) => {
  const out = [];
  let cur = cells;
  for (let i = 0; i < n; i++) {
    out.push({ id: `${id}${i}`, cells: cur });
    cur = rot(cur);
  }
  return out;
};

export const PIECES = [
  { id: '1x1', cells: rect(1, 1) },
  { id: '1x2', cells: rect(1, 2) },
  { id: '2x1', cells: rect(2, 1) },
  { id: '1x3', cells: rect(1, 3) },
  { id: '3x1', cells: rect(3, 1) },
  { id: '1x4', cells: rect(1, 4) },
  { id: '4x1', cells: rect(4, 1) },
  { id: '1x5', cells: rect(1, 5) },
  { id: '5x1', cells: rect(5, 1) },
  { id: '2x2', cells: rect(2, 2) },
  { id: '3x3', cells: rect(3, 3) },
  ...rotations('L', [[0, 0], [1, 0], [1, 1]], 4),
  ...rotations('BL', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 4),
  ...rotations('T', [[0, 0], [0, 1], [0, 2], [1, 1]], 4),
  ...rotations('S', [[0, 1], [0, 2], [1, 0], [1, 1]], 2),
  ...rotations('Z', [[0, 0], [0, 1], [1, 1], [1, 2]], 2),
];

const COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac'];

const emptyGrid = () => Array.from({ length: SIZE }, () => Array(SIZE).fill(null));

function deal(rng) {
  return Array.from({ length: 3 }, () => {
    const p = PIECES[Math.floor(rng() * PIECES.length)];
    const color = COLORS[Math.floor(rng() * COLORS.length)];
    return { id: p.id, cells: p.cells.map(([r, c]) => [r, c]), color };
  });
}

export function createGame(rng = Math.random) {
  const state = { grid: emptyGrid(), tray: deal(rng), score: 0, combo: 0, over: false, rng };
  state.over = !anyMoveLeft(state);
  return state;
}

export function canPlace(grid, piece, row, col) {
  return piece.cells.every(([dr, dc]) => {
    const r = row + dr;
    const c = col + dc;
    return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < SIZE && c >= 0 && c < SIZE && grid[r][c] === null;
  });
}

export function anyMoveLeft(state) {
  return state.tray.some((p) => {
    if (!p) return false;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (canPlace(state.grid, p, r, c)) return true;
    return false;
  });
}

// Result `combo` = state.combo after the move (consecutive clearing moves incl. this one; 0 if no clear).
export function place(state, trayIndex, row, col) {
  const piece = state.tray[trayIndex];
  if (state.over || !piece || !canPlace(state.grid, piece, row, col)) return { ok: false };

  const { grid } = state;
  const placedCells = piece.cells.map(([dr, dc]) => [row + dr, col + dc]);
  for (const [r, c] of placedCells) grid[r][c] = piece.color;

  const clearedRows = [];
  const clearedCols = [];
  for (let i = 0; i < SIZE; i++) {
    if (grid[i].every((v) => v !== null)) clearedRows.push(i);
    if (grid.every((rw) => rw[i] !== null)) clearedCols.push(i);
  }
  for (const r of clearedRows) for (let c = 0; c < SIZE; c++) grid[r][c] = null;
  for (const c of clearedCols) for (let r = 0; r < SIZE; r++) grid[r][c] = null;

  const n = clearedRows.length + clearedCols.length;
  const bonus = n ? 10 * n * n * (state.combo + 1) : 0;
  const gained = placedCells.length + bonus;
  state.combo = n ? state.combo + 1 : 0;
  state.score += gained;

  state.tray[trayIndex] = null;
  if (state.tray.every((p) => p === null)) state.tray = deal(state.rng);
  state.over = !anyMoveLeft(state);

  return { ok: true, placedCells, clearedRows, clearedCols, gained, combo: state.combo };
}
