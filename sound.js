// WebAudio synth sounds. No audio files. The AudioContext is created on the first play() call,
// which runs from a user gesture, so browsers allow it. Without AudioContext, every call is a no-op.

const SOUNDS = {
  pick:     [{ type: 'sine', f: 660, f2: 880, dur: 0.07, vol: 0.15 }],
  place:    [{ type: 'triangle', f: 220, f2: 140, dur: 0.09, vol: 0.25 }],
  invalid:  [{ type: 'square', f: 150, f2: 120, dur: 0.18, vol: 0.06 }],
  clear:    [
    { type: 'sine', f: 523, dur: 0.09, vol: 0.2, at: 0 },
    { type: 'sine', f: 659, dur: 0.09, vol: 0.2, at: 0.06 },
    { type: 'sine', f: 784, dur: 0.09, vol: 0.2, at: 0.12 },
  ],
  combo:    [
    { type: 'triangle', f: 784,  dur: 0.08, vol: 0.18, at: 0 },
    { type: 'triangle', f: 988,  dur: 0.08, vol: 0.18, at: 0.05 },
    { type: 'triangle', f: 1175, dur: 0.08, vol: 0.18, at: 0.10 },
    { type: 'triangle', f: 1568, dur: 0.08, vol: 0.18, at: 0.15 },
  ],
  gameover: [
    { type: 'sawtooth', f: 392, dur: 0.1, vol: 0.12, at: 0 },
    { type: 'sawtooth', f: 311, dur: 0.1, vol: 0.12, at: 0.08 },
    { type: 'sawtooth', f: 262, dur: 0.1, vol: 0.12, at: 0.16 },
    { type: 'sawtooth', f: 196, f2: 150, dur: 0.1, vol: 0.12, at: 0.24 },
  ],
};

let ctx = null;
let muted = false;

function getCtx() {
  if (ctx) return ctx;
  const AC = typeof AudioContext !== 'undefined' ? AudioContext
    : typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(c, n) {
  const t0 = c.currentTime + (n.at || 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = n.type;
  osc.frequency.setValueAtTime(n.f, t0);
  if (n.f2) osc.frequency.exponentialRampToValueAtTime(n.f2, t0 + n.dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(n.vol, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + n.dur + 0.02);
}

export function play(name) {
  if (muted || !SOUNDS[name]) return;
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  for (const n of SOUNDS[name]) tone(c, n);
}

export function setMuted(value) {
  muted = !!value;
}

export function isMuted() {
  return muted;
}
