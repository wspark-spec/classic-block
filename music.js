// Original procedural background music (WebAudio, no audio files). 100 BPM, 16 bars = 38.4 s loop.
// Voices: soft pad, bass, light arpeggio, sparse melody. Progression and melody composed for this game.
// Scheduling: a short setTimeout tick queues whole bars ahead on the audio clock (lookahead), so timing never drifts.

const BPM = 100;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const LOOKAHEAD = 0.6; // seconds of audio queued ahead
const TICK_MS = 100;
const MASTER = 0.12;

// [pad triad (midi), bass root (midi)] per bar. Am F C G | Am F Dm Em | F G Em Am | Dm G C G
const BARS = [
  [[57, 60, 64], 45], [[57, 60, 65], 41], [[55, 60, 64], 48], [[55, 59, 62], 43],
  [[57, 60, 64], 45], [[57, 60, 65], 41], [[57, 62, 65], 38], [[55, 59, 64], 40],
  [[57, 60, 65], 41], [[55, 59, 62], 43], [[55, 59, 64], 40], [[57, 60, 64], 45],
  [[57, 62, 65], 38], [[55, 59, 62], 43], [[55, 60, 64], 48], [[55, 59, 62], 43],
];

// melody per bar: [beat, midi, lengthInBeats]
const MELODY = [
  [[0, 76, 1.5], [1.5, 72, 0.5], [2, 74, 2]],
  [[0, 72, 1], [1, 69, 1], [2, 72, 2]],
  [[0, 76, 1.5], [1.5, 79, 0.5], [2, 76, 2]],
  [[0, 74, 2], [2, 71, 2]],
  [],
  [[1, 69, 1], [2, 72, 1], [3, 76, 1]],
  [[0, 74, 2], [2, 77, 1], [3, 74, 1]],
  [[0, 76, 3]],
  [[0, 72, 1.5], [1.5, 76, 0.5], [2, 77, 2]],
  [[0, 79, 1], [1, 74, 1], [2, 71, 2]],
  [[0, 76, 2], [2, 79, 2]],
  [[0, 81, 2], [2, 76, 2]],
  [[0, 77, 1], [1, 74, 1], [2, 69, 2]],
  [[0, 71, 1], [1, 74, 1], [2, 79, 2]],
  [[0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 2]],
  [[0, 71, 2], [2, 74, 2]],
];

const ARP = [[0, 1, 2, 3, 2, 1, 2, 1], [0, 2, 1, 3, 1, 2, 3, 2]];

let ctx = null;
let master = null;
let bus = null;
let timer = null;
let nextBar = 0;
let barIdx = 0;
let started = false;
let muted = false;
let stopped = false;
let listening = false;

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function note(type, midi, t, dur, vol, attack, detune) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz(midi), t);
  if (detune) o.detune.setValueAtTime(detune, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function scheduleBar(i, t) {
  const [triad, root] = BARS[i];
  // pad: two slightly detuned oscillators per note, slow swell across the bar (overlaps next bar)
  for (const m of triad) {
    note('sine', m, t, BAR + 0.5, 0.05, 0.8, -6);
    note('triangle', m, t, BAR + 0.5, 0.025, 0.8, 6);
  }
  // bass: root on beat 1 (long) and a soft octave-below pulse on beat 3
  note('sine', root, t, BEAT * 2.4, 0.2, 0.02);
  note('sine', root, t + BEAT * 2, BEAT * 1.6, 0.14, 0.02);
  // arpeggio: eighth notes over triad + octave, one octave up
  const tones = [triad[0] + 12, triad[1] + 12, triad[2] + 12, triad[0] + 24];
  const pat = ARP[i % 2];
  for (let k = 0; k < 8; k++) note('triangle', tones[pat[k]], t + k * BEAT / 2, BEAT * 0.9, 0.035, 0.01);
  // melody: sparse, soft sine + faint triangle
  for (const [b, m, len] of MELODY[i]) {
    const s = t + b * BEAT;
    const d = len * BEAT * 0.95;
    note('sine', m, s, d, 0.07, 0.04);
    note('triangle', m, s, d, 0.02, 0.04);
  }
}

function tick() {
  timer = null;
  if (!ctx || ctx.state !== 'running') return;
  if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.05;
  while (nextBar < ctx.currentTime + LOOKAHEAD) {
    scheduleBar(barIdx, nextBar);
    barIdx = (barIdx + 1) % BARS.length;
    nextBar += BAR;
  }
  timer = setTimeout(tick, TICK_MS);
}

function run() {
  if (!ctx || muted || !started || stopped) return;
  const go = () => { if (timer === null && !muted && !stopped && !document.hidden) tick(); };
  if (ctx.state === 'running') go();
  else ctx.resume().then(go, () => {});
}

function halt() {
  if (timer !== null) { clearTimeout(timer); timer = null; }
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
}

function onVisibility() {
  if (document.hidden) halt();
  else run();
}

export function startMusic() {
  if (typeof document !== 'undefined' && !listening) {
    listening = true;
    document.addEventListener('visibilitychange', onVisibility);
  }
  stopped = false;
  if (!ctx) {
    const AC = typeof AudioContext !== 'undefined' ? AudioContext
      : typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = MASTER;
    bus = ctx.createBiquadFilter();
    bus.type = 'lowpass';
    bus.frequency.value = 2600;
    bus.connect(master).connect(ctx.destination);
    nextBar = ctx.currentTime + 0.1;
  }
  started = true;
  run();
}

export function stopMusic() {
  stopped = true;
  started = false;
  barIdx = 0;
  halt();
}

export function setMusicMuted(value) {
  muted = !!value;
  if (muted) halt();
  else run();
}

export function isMusicMuted() {
  return muted;
}
