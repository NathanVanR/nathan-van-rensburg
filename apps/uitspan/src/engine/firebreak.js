// The firebreak: a ring of bare earth round the village, cut and kept open by people with that job.
// Grass grows back over it in the wet months, so it is a standing task and not a single build.
import { BLD } from './data.js';
import { N, GROUND, cellCentre } from './map.js';

export const BREAK_JOB = -1, BREAK_SLOTS = 8, GAP = 3;   // GAP: squares of open ground left between buildings and the ring
export const breakers = (s) => s.ppl.filter((p) => p.job === BREAK_JOB).length;

// Squares just outside everything within GAP of a building. Distant gathering huts are left out, or the ring would be endless.
export function ringOf(s, cellsOf) {
  const near = new Uint8Array(N * N), cells = (b) => cellsOf(b.type, b.ix, b.iz, b.rot);
  const spread = (b) => { for (const k of cells(b)) for (let dj = -GAP; dj <= GAP; dj++) for (let di = -GAP; di <= GAP; di++) { const i = (k % N) + di, j = Math.floor(k / N) + dj; if (i >= 0 && j >= 0 && i < N && j < N) near[j * N + i] = 1; } };
  const far = (b) => BLD[b.type].cat === 'gather' && !BLD[b.type].store, left = s.bld.filter(far); for (const b of s.bld) if (!far(b)) spread(b);
  for (let again = true; again;) { again = false; for (const b of left.slice()) if (cells(b).some((k) => [-2, -1, 0, 1, 2].some((dj) => [-2, -1, 0, 1, 2].some((di) => near[k + dj * N + di])))) { left.splice(left.indexOf(b), 1); spread(b); again = true; } }
  // whatever the outside cannot reach is inside, so yards between buildings need no ring of their own
  const out = new Uint8Array(N * N), q = []; for (let i = 0; i < N; i++) for (const k of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!near[k] && !out[k]) { out[k] = 1; q.push(k); }
  while (q.length) { const k = q.pop(), i = k % N, j = Math.floor(k / N); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, c = y * N + x; if (x >= 0 && y >= 0 && x < N && y < N && !near[c] && !out[c]) { out[c] = 1; q.push(c); } } }
  const ring = []; for (let k = 0; k < N * N; k++) { if (!out[k] || GROUND[k] !== 0) continue; const i = k % N, j = Math.floor(k / N); let edge = false; for (let b = -1; b <= 1 && !edge; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < N && near[(j + b) * N + i + a]) { edge = true; break; } if (edge) ring.push(k); }
  return ring;
}

export function createFirebreak(s, { rng, nav, has, cellsOf, wear }) {
  s.brk ||= { cut: [], v: 0 };
  let ring = null, cut = new Set(s.brk.cut);
  const cells = () => (ring ||= ringOf(s, cellsOf)), save = () => { s.brk.cut = [...cut]; s.brk.v++; };
  const todo = () => cells().filter((k) => !cut.has(k));
  return {
    cells, has: (k) => cut.has(k), changed() { ring = null; },
    share() { const c = cells(); return c.length ? c.filter((k) => cut.has(k)).length / c.length : 1; },
    // The next stretch for this person. False when the whole ring is open, so they help elsewhere.
    plan(p) {
      const l = todo(); if (!l.length) return false; let best = l[0], bd = 1e9;
      for (const k of l) { const [x, z] = cellCentre(k % N, Math.floor(k / N)), taken = s.ppl.some((o) => o !== p && o.dig === k), d = Math.hypot(x - p.x, z - p.z) + (taken ? 30 : 0) + x * 0.08; if (d < bd) { bd = d; best = k; } }   // the west side first: that is where the fires come from
      p.dig = best; const [x, z] = cellCentre(best % N, Math.floor(best / N)), to = nav().nearestFree(x, z) || [p.x, p.z];
      p.q = [{ k: 'go', x: to[0], z: to[1] }, { k: 'work', t: has('breaks') ? 1.1 : 2.2, act: 'dig', fx: x, fz: z + 1 }, { k: 'do', op: 'clear', cell: best }]; return true;
    },
    ops: { clear(p, q) { delete p.dig; if (cut.has(q.cell)) return; cut.add(q.cell); save(); wear(); } },
    finish() { for (const k of cells()) cut.add(k); save(); },
    month(m) { if (m < 1 || m > 6 || !cut.size) return; for (const k of [...cut]) if (rng() < 0.1) cut.delete(k); save(); },
  };
}
