// The valley: heights, river, hills and everything that can be gathered. One hand-tuned map, no DOM, no three.js.
export const N = 64, CS = 2, X0 = -64;
export const CAMP = { ix: 30, iz: 33 };
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const riverX = (z) => 30 + 8 * Math.sin(z * 0.045) + 3 * Math.sin(z * 0.11 + 1);
export const RIVER_HALF = 3.4;
export const FORDS = [-22, 34];
const HILLS = [[-52, -46, 26, 15], [-58, 8, 15, 9], [54, -52, 22, 13], [60, 14, 13, 8], [-22, -66, 18, 9], [-50, 62, 18, 9], [20, -70, 16, 8]];

export function heightAt(x, z) {
  let h = 0.35 * Math.sin(x * 0.06 + 1) * Math.cos(z * 0.05) + 0.2 * Math.sin(z * 0.09 + x * 0.03);
  for (const [hx, hz, r, k] of HILLS) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1) h += k * (1 - ss(0.15, 1, d)); }
  const e = Math.max(Math.abs(x), Math.abs(z)); h += ss(62, 110, e) * 9 * (0.6 + 0.4 * Math.sin(x * 0.05) * Math.cos(z * 0.06));
  const r = Math.abs(x - riverX(z)); const cut = 1 - ss(RIVER_HALF - 1.4, RIVER_HALF + 2.6, r);
  const ford = Math.max(...FORDS.map((f) => 1 - ss(2, 5, Math.abs(z - f))));
  return h * (1 - cut) + cut * (-1.7 + ford * 1.05);
}
export const WATER_Y = -0.62;

export const cellAt = (x, z) => [Math.floor((x - X0) / CS), Math.floor((z - X0) / CS)];
export const cellCentre = (i, j) => [X0 + (i + 0.5) * CS, X0 + (j + 0.5) * CS];

// 0 land, 1 river, 2 too steep, 3 ford
export const GROUND = new Uint8Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const [x, z] = cellCentre(i, j), r = Math.abs(x - riverX(z));
  const slope = Math.max(Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)), Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1))) / 2;
  GROUND[j * N + i] = r < RIVER_HALF + 0.9 ? (FORDS.some((f) => Math.abs(z - f) < 2.6) ? 3 : 1) : slope > 0.42 ? 2 : 0;
}

function makeNodes() {
  const R = mulberry32(1851), out = [], used = new Set();
  const add = (type, x, z, amt) => {
    const [i, j] = cellAt(x, z); if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) return false;
    const k = j * N + i; if (GROUND[k] !== 0 || used.has(k)) return false;
    if (type !== 'reeds' && type !== 'clay' && Math.hypot(x - 0, z - 6) < 15) return false;
    used.add(k); out.push({ id: out.length, type, x, z, amt, s: 0.8 + R() * 0.45 }); return true;
  };
  const cluster = (type, cx, cz, r, n, amt) => { for (let k = 0, t = 0; k < n && t < n * 14; t++) { const a = R() * 6.283, d = Math.sqrt(R()) * r; if (add(type, cx + Math.cos(a) * d, cz + Math.sin(a) * d, amt)) k++; } };
  cluster('stone', -31, 20, 5, 6, 500); cluster('stone', -6, -46, 5, 5, 500);
  cluster('clay', 16, 34, 6, 6, 500); cluster('coal', -30, 46, 5, 6, 500);
  cluster('tree', -30, -24, 15, 62, 14); cluster('tree', 6, -36, 10, 26, 14); cluster('tree', 48, 2, 13, 26, 14); cluster('tree', -14, 50, 9, 18, 14);
  for (let k = 0; k < 60; k++) add('tree', (R() - 0.5) * 118, (R() - 0.5) * 118, 14);
  for (let z = -58; z < 60; z += 2.1) for (const s of [-1, 1]) if (R() < 0.55) add('reeds', riverX(z) + s * (RIVER_HALF + 1.6 + R() * 1.4), z, 16);
  for (const [x, z] of [[-24, 34], [2, 56], [50, 40], [48, -24]]) out.push({ id: out.length, type: 'game', x, z, amt: 32, s: 1 });
  return out;
}
export const NODES = makeNodes();
export const NODE_NAME = { tree: 'Trees', reeds: 'Reed bed', stone: 'Stone outcrop', clay: 'Clay bank', coal: 'Surface coal', game: 'Blesbok herd' };
// Game drifts about slowly; t is game time in seconds.
export const nodePos = (n, t) => (n.type === 'game' ? [n.x + Math.sin(t * 0.013 + n.id) * 6, n.z + Math.cos(t * 0.009 + n.id * 2) * 5] : [n.x, n.z]);
