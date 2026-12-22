// Plays the tunes with instruments made in the browser: a plucked guitar and a concertina. No sound files.
import { score, choose } from './tunes.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const LEVEL = 0.85, GAP = [9, 20];

// The instruments, for a live or an offline audio context.
export function makeBand(ctx) {
  const out = ctx.createGain(), wet = ctx.createGain(), room = ctx.createConvolver(), R = ctx.sampleRate, plucks = new Map();
  const len = Math.floor(R * 1.6), ir = ctx.createBuffer(2, len, R); for (const ch of [0, 1]) { const d = ir.getChannelData(ch); let low = 0; for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * 0.35; d[i] = low * (1 - i / len) ** 3; } }
  room.buffer = ir; wet.gain.value = 0.22; out.connect(wet).connect(room); room.connect(ctx.destination); out.connect(ctx.destination);
  // A plucked string: a burst of noise going round a short loop, losing its brightness each time.
  function pluck(m) {
    if (plucks.has(m)) return plucks.get(m); const f = hz(m), P = R / f - 0.5, N = Math.floor(P), frac = P - N, n = Math.floor(R * 2.6), buf = ctx.createBuffer(1, n, R), y = buf.getChannelData(0), keep = 0.5 ** (1 / (f * (m < 52 ? 0.75 : 0.5)));
    let low = 0, mean = 0; for (let i = 0; i <= N; i++) { low += ((Math.random() * 2 - 1) - low) * 0.45; y[i] = low; mean += low; } mean /= N + 1; for (let i = 0; i <= N; i++) y[i] -= mean;
    const at = (i) => (i < 0 ? 0 : y[i]); for (let i = N + 1; i < n; i++) { const a = at(i - N) * (1 - frac) + at(i - N - 1) * frac, b = at(i - N - 1) * (1 - frac) + at(i - N - 2) * frac; y[i] = keep * 0.5 * (a + b); }
    let top = 0; for (const v of y) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) y[i] = (y[i] / top) * Math.min(1, i / 60) * Math.min(1, (n - i) / 4000); plucks.set(m, buf); return buf;
  }
  function note(e, t) {
    const g = ctx.createGain(); g.connect(out);
    if (e.voice === 'concertina') {
      const lp = ctx.createBiquadFilter(), end = t + e.d; lp.type = 'lowpass'; lp.frequency.value = 1900; lp.connect(g); const v = e.v * 0.16; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.linearRampToValueAtTime(v * 0.8, Math.max(t + 0.06, end - 0.05)); g.gain.linearRampToValueAtTime(0, end + 0.07);
      for (const [type, cents, k] of [['sawtooth', -5, 0.6], ['square', 6, 0.4]]) { const o = ctx.createOscillator(), w = ctx.createGain(); o.type = type; o.frequency.value = hz(e.m); o.detune.value = cents; w.gain.value = k; o.connect(w).connect(lp); o.start(t); o.stop(end + 0.1); }
    } else {
      const b = ctx.createBufferSource(); b.buffer = pluck(e.m); g.gain.setValueAtTime(e.v * 0.6, t); g.gain.setTargetAtTime(0, t + e.d, 0.18); b.connect(g); b.start(t); b.stop(t + Math.min(2.6, e.d + 1.2));
    }
  }
  return { out, note };
}

// state: gives the current game, so the tune can suit the season and the size of the town.
export function createMusic(state) {
  let ctx = null, band = null, on = false, tune = null, next = 0, last = null, timer = 0, off = 0;
  function tick() {
    if (!ctx || ctx.state !== 'running') return; const now = ctx.currentTime;
    if (!tune) { if (now < next) return; last = choose(state(), last); tune = { ...score(last), at: now + 0.15, i: 0 }; }
    while (tune.i < tune.notes.length && tune.at + tune.notes[tune.i].t < now + 1.6) { const e = tune.notes[tune.i++]; band.note(e, Math.max(now, tune.at + e.t)); }
    if (now > tune.at + tune.length) { tune = null; next = now + GAP[0] + Math.random() * (GAP[1] - GAP[0]); }
  }
  const awake = () => { if (!ctx) return; if (on && !document.hidden) ctx.resume().catch(() => {}); else ctx.suspend().catch(() => {}); };
  document.addEventListener('visibilitychange', awake);
  return {
    // Browsers only allow sound after a tap, so call this from one.
    set(v) {
      on = v; clearTimeout(off); const C = window.AudioContext || window.webkitAudioContext; if (!C || (!v && !ctx)) return;
      if (!ctx) { ctx = new C(); band = makeBand(ctx); band.out.gain.value = 0; timer = setInterval(tick, 400); }
      band.out.gain.setTargetAtTime(v ? LEVEL : 0, ctx.currentTime, 0.12); if (v) awake(); else off = setTimeout(awake, 600);
    },
    get info() { return { on, playing: tune && last, state: ctx && ctx.state, time: ctx && ctx.currentTime }; },
    dispose() { clearInterval(timer); clearTimeout(off); document.removeEventListener('visibilitychange', awake); if (ctx) ctx.close().catch(() => {}); ctx = null; },
  };
}
