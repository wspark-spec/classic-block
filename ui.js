import { SIZE, createGame, canPlace, place, anyMoveLeft } from './engine.js';

const $ = (id) => document.getElementById(id);
const boardEl = $('board'), trayEl = $('tray');
const GAP = 3;
// optional modules: game runs if either import fails
let snd = null, fx = null;
const play = (n) => { try { snd?.play(n); } catch {} };
const fxDo = (f, ...a) => { try { fx?.[f](...a); } catch {} };
const muteBtn = $('mute');
const syncMute = () => {
  const m = snd.isMuted();
  muteBtn.textContent = m ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-pressed', m);
  muteBtn.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound');
};
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
import('./sound.js').then((m) => {
  snd = m;
  snd.setMuted(store.get('classicblock.mute') === 'off');
  muteBtn.hidden = false;
  syncMute();
  muteBtn.addEventListener('click', () => {
    snd.setMuted(!snd.isMuted());
    store.set('classicblock.mute', snd.isMuted() ? 'off' : 'on');
    syncMute();
  });
}).catch(() => {});

// background music: optional, restored mute state is applied before the first startMusic()
let mus = null, musicOn = store.get('classicblock.music') !== 'off';
const musicBtn = $('music');
const syncMusic = () => {
  musicBtn.textContent = musicOn ? '🎵' : '🎶';
  musicBtn.classList.toggle('off', !musicOn);
  musicBtn.setAttribute('aria-pressed', musicOn);
  musicBtn.setAttribute('aria-label', musicOn ? 'Turn music off' : 'Turn music on');
};
// startMusic() is idempotent; call it on every input (down, up, touchend, key) so the gesture
// that iOS accepts and a late-arriving import both get a chance. ponytail: no "is playing" API, so never stops retrying.
const kickMusic = () => { try { if (musicOn) mus?.startMusic(); } catch {} };
['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach((t) => addEventListener(t, kickMusic, { capture: true, passive: true }));
import('./music.js').then((m) => {
  mus = m;
  m.setMusicMuted(!musicOn);
  musicBtn.hidden = false;
  syncMusic();
  musicBtn.addEventListener('click', () => {
    musicOn = !musicOn;
    store.set('classicblock.music', musicOn ? 'on' : 'off');
    m.setMusicMuted(!musicOn);
    syncMusic();
    kickMusic();
  });
}).catch(() => {});
import('./fx.js').then((m) => { fx = m; fxDo('initFx', document.body); }).catch(() => {});

let state, busy = false, drag = null, best = 0;

try { best = +(localStorage.getItem('classicblock.best') ?? localStorage.getItem('gridburst.best')) || 0; } catch {}
const saveBest = () => { try { localStorage.setItem('classicblock.best', best); } catch {} };

// 64 board cells, index = r*SIZE + c
const cells = [];
for (let i = 0; i < SIZE * SIZE; i++) {
  const d = document.createElement('div');
  d.className = 'c';
  boardEl.append(d);
  cells.push(d);
}
const cellAt = (r, c) => cells[r * SIZE + c];

function paint(grid) {
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const el = cellAt(r, c), v = grid[r][c];
    el.className = v ? 'c f' : 'c';
    el.style.background = v || '';
  }
}

// builds a piece grid element; cs = cell px size (CSS var if null)
function pieceEl(piece, cls) {
  const rows = Math.max(...piece.cells.map((p) => p[0])) + 1;
  const cols = Math.max(...piece.cells.map((p) => p[1])) + 1;
  const el = document.createElement('div');
  el.className = cls;
  el.style.gridTemplateColumns = `repeat(${cols}, auto)`;
  el.style.gridTemplateRows = `repeat(${rows}, auto)`;
  const on = new Set(piece.cells.map((p) => p[0] * cols + p[1]));
  for (let i = 0; i < rows * cols; i++) {
    const b = document.createElement('i');
    if (on.has(i)) b.style.background = piece.color; else b.className = 'e';
    el.append(b);
  }
  el.dataset.rows = rows; el.dataset.cols = cols;
  return el;
}

function renderTray() {
  trayEl.replaceChildren();
  state.tray.forEach((p, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    if (p) {
      const el = pieceEl(p, 'piece');
      el.dataset.i = i;
      if (!canFitAnywhere(p)) el.classList.add('dead');
      slot.append(el);
    }
    trayEl.append(slot);
  });
}

function canFitAnywhere(p) {
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (canPlace(state.grid, p, r, c)) return true;
  return false;
}

function setScore() {
  $('score').textContent = state.score;
  $('best').textContent = best;
}

function newGame() {
  state = createGame();
  busy = false;
  $('over').hidden = true;
  paint(state.grid);
  renderTray();
  setScore();
}

// ---- drag & drop ----
function metrics() {
  const r0 = cells[0].getBoundingClientRect();
  return { x0: r0.left, y0: r0.top, cs: r0.width, pitch: r0.width + GAP };
}

function clearPreview() {
  for (const el of cells) { el.classList.remove('ok', 'bad'); }
}

function anchorFor(g, m) {
  const left = g.x - g.dx, top = g.y - g.dy;
  return { row: Math.round((top - m.y0) / m.pitch), col: Math.round((left - m.x0) / m.pitch), left, top };
}

function updateDrag(e) {
  const g = drag;
  g.x = e.clientX; g.y = e.clientY;
  const m = metrics();
  const a = anchorFor(g, m);
  g.ghost.style.transform = `translate(${a.left}px, ${a.top}px)`;
  clearPreview();
  const piece = state.tray[g.i];
  const ok = canPlace(state.grid, piece, a.row, a.col);
  g.target = ok ? a : null;
  for (const [dr, dc] of piece.cells) {
    const r = a.row + dr, c = a.col + dc;
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) cellAt(r, c).classList.add(ok ? 'ok' : 'bad');
  }
}

trayEl.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.slot')?.querySelector('.piece');
  if (!el || busy || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  const i = +el.dataset.i, piece = state.tray[i];
  const m = metrics();
  const rows = +el.dataset.rows, cols = +el.dataset.cols;
  const ghost = pieceEl(piece, 'ghost');
  ghost.style.gridTemplateColumns = `repeat(${cols}, ${m.cs}px)`;
  ghost.style.gridTemplateRows = `repeat(${rows}, ${m.cs}px)`;
  document.body.append(ghost);
  const w = cols * m.pitch - GAP, h = rows * m.pitch - GAP;
  // touch: lift piece above the finger so it stays visible
  drag = { i, el, ghost, pid: e.pointerId, dx: w / 2, dy: e.pointerType === 'mouse' ? h / 2 : h + 28, target: null };
  el.classList.add('dragging');
  play('pick');
  el.setPointerCapture(e.pointerId);
  updateDrag(e);
});

trayEl.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.pid) updateDrag(e); });
const end = (e, commit) => {
  if (!drag || e.pointerId !== drag.pid) return;
  const g = drag; drag = null;
  g.ghost.remove();
  g.el.classList.remove('dragging');
  clearPreview();
  if (commit && g.target) drop(g.i, g.target.row, g.target.col);
  else if (commit) play('invalid');
};
trayEl.addEventListener('pointerup', (e) => end(e, true));
trayEl.addEventListener('pointercancel', (e) => end(e, false));
// right-click or any capture loss without pointerup must not leave the drag stuck
trayEl.addEventListener('lostpointercapture', (e) => end(e, false));
for (const el of [boardEl, trayEl]) el.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- placement + animation ----
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function drop(i, row, col) {
  const piece = state.tray[i];
  const before = state.grid.map((r) => r.slice());
  const res = place(state, i, row, col);
  if (!res.ok) return;
  busy = true;
  // show pre-clear board: old grid + placed cells
  for (const [r, c] of res.placedCells) before[r][c] = piece.color;
  paint(before);
  for (const [r, c] of res.placedCells) cellAt(r, c).classList.add('drop');
  setScore();
  play('place');
  const lines = res.clearedRows.length + res.clearedCols.length;
  if (lines) {
    await wait(120);
    const hit = new Set();
    for (const r of res.clearedRows) for (let c = 0; c < SIZE; c++) hit.add(r * SIZE + c);
    for (const c of res.clearedCols) for (let r = 0; r < SIZE; r++) hit.add(r * SIZE + c);
    hit.forEach((k) => cells[k].classList.add('clr'));
    showCombo(lines, res.combo);
    play(res.combo > 1 ? 'combo' : 'clear');
    let sx = 0, sy = 0;
    hit.forEach((k) => {
      const b = cells[k].getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      sx += x; sy += y;
      fxDo('burst', x, y, before[Math.floor(k / SIZE)][k % SIZE]);
    });
    const mx = sx / hit.size, my = sy / hit.size;
    if (lines > 1) fxDo('shake', boardEl);
    fxDo('floatText', mx, my, `+${res.gained}`);
    if (res.combo > 1) fxDo('floatText', mx, my - 36, `Combo x${res.combo}`);
    await wait(420);
  }
  paint(state.grid);
  renderTray();
  if (state.score > best) { best = state.score; saveBest(); }
  setScore();
  const s = $('score'); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
  if (state.over || !anyMoveLeft(state)) return gameOver();
  busy = false;
}

function showCombo(lines, combo) {
  const el = $('combo');
  el.textContent = (lines > 1 ? `${lines} LINES! ` : 'LINE! ') + (combo > 1 ? `COMBO x${combo}` : '');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

async function gameOver() {
  await wait(500);
  play('gameover');
  $('final').textContent = state.score;
  $('newbest').hidden = !(state.score > 0 && state.score >= best);
  $('over').hidden = false;
}

$('restart').addEventListener('click', newGame);
newGame();
