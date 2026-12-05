// GridBurst visual effects: particles, floating text, shake. Canvas overlay, rAF loop runs only while active.
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const reduced = () => !!(mq && mq.matches);

let canvas, ctx, dpr = 1, raf = 0, last = 0;
const parts = [];
const texts = [];

function size() {
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}

export function initFx(containerEl) {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
  (containerEl || document.body).appendChild(canvas);
  ctx = canvas.getContext('2d');
  size();
  addEventListener('resize', () => { size(); });
}

function start() {
  if (!canvas) initFx(document.body);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);

  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vy += 900 * dt;
    p.vx *= 1 - 1.5 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.fillStyle = '#fff';
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.age += dt;
    if (t.age >= t.dur) { texts.splice(i, 1); continue; }
    const k = t.age / t.dur;
    const rise = reduced() ? 0 : 60 * (1 - (1 - k) * (1 - k));
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.strokeText(t.text, t.x, t.y - rise);
    ctx.fillText(t.text, t.x, t.y - rise);
  }
  ctx.globalAlpha = 1;

  raf = parts.length || texts.length ? requestAnimationFrame(frame) : 0;
  if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
}

export function burst(x, y, color = '#ffd24a', count = 18) {
  if (reduced()) return;
  const px = x - scrollX, py = y - scrollY;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 320, max = 0.5 + Math.random() * 0.5;
    parts.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, s: 4 + Math.random() * 6,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: max, max, color });
  }
  start();
}

export function floatText(x, y, text) {
  texts.push({ x: x - scrollX, y: y - scrollY, text: String(text), age: 0, dur: reduced() ? 0.9 : 1.1 });
  start();
}

export function shake(el, ms = 250) {
  if (reduced() || !el || !el.animate) return;
  const m = 6;
  el.animate([
    { transform: 'translate(0,0)' },
    { transform: `translate(${-m}px,${m / 2}px)` },
    { transform: `translate(${m}px,${-m / 2}px)` },
    { transform: `translate(${-m / 2}px,${-m}px)` },
    { transform: `translate(${m / 2}px,${m}px)` },
    { transform: 'translate(0,0)' },
  ], { duration: ms, easing: 'ease-out' });
}
