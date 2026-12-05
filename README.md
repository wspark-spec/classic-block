# 클래식블록 (Classic Block)

Place block pieces on an 8x8 grid, clear full rows and columns, and chase your best score.

## How to play

- The tray holds 3 pieces. Drag one onto the board (mouse or touch).
- A light preview on the board means the piece fits; red means it does not.
- Pieces cannot rotate. A piece must fit fully on empty cells.
- Every full row and every full column clears after a placement.
- When all 3 tray pieces are used, 3 new random pieces are dealt.
- The game ends when no remaining tray piece fits anywhere.
- Your best score is saved in the browser (localStorage, key `classicblock.best`; the old `gridburst.best` is still read once so no score is lost).
- Sound effects (pick, place, invalid, clear, combo, game over) are synthesized in the browser. Tap the speaker button in the header to mute or unmute.
- Line clears and combos play particle bursts, floating text and a board shake.

## Scoring

| Event | Points |
|---|---|
| Each cell placed | +1 |
| Clearing N lines in one move | +10 × N × N |
| Combo: previous move also cleared lines | clear bonus × (combo + 1) |

"Combo" counts consecutive clearing moves before the current one.

## How to run

No dependencies and no build step. The page loads ES modules, so serve it over HTTP:

```sh
cd projects/gridburst
python3 -m http.server 8765
```

Then open http://localhost:8765

## File map

| File | Owner | What it does |
|---|---|---|
| `engine.js` | Engine | Pure game logic, no DOM |
| `engine.test.mjs` | Engine | Tests for `engine.js`; `node engine.test.mjs` exits 0 on pass |
| `index.html` | Designer | Page layout |
| `style.css` | Designer | Styling |
| `ui.js` | Designer | Drag and drop, placement preview, clear animation, scores, mute button |
| `sound.js` | Sound | WebAudio sound effects and mute state |
| `fx.js` | Sparks | Canvas particles, floating text, shake |
| `SPEC.md` | god | Rules, piece set, and the `engine.js` API contract |
| `README.md` | Scribe | This file |

## Credits

Built by the Munder Difflin floor: Engine, Designer, Sound, Sparks, Tester, Scribe, Polish
