// The real site: Grace Community Church property, Memel Rd, Newcastle KZN.
// Traced by hand from a satellite screenshot (about 0.392 m per pixel) and corrected by the organisers.
// World units are metres: +x is east, +z is south, +y is up. The origin sits near the middle of the lawn.
// Heights are ESTIMATES: the lawn is a flat terrace, the car park steps up in three levels, and a steep bank
// separates the two. Refine them when real survey data turns up.

// The map is drawn smaller than the real property so that attractions fill it. 1 would be life size.
export const SCALE = 0.6;
export const MPP = 0.392 * SCALE;
const OX = 500, OY = 430;
export const w = (px, py) => [(px - OX) * MPP, (py - OY) * MPP];
const W = (pts) => pts.map((p) => w(p[0], p[1]));

export function pointInPoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- outlines (pixels of the reference screenshot, converted to metres) ---------- */
export const BOUNDARY = W([
  [232, 668], [168, 624], [88, 586], [24, 532], [50, 416], [102, 316], [130, 260], [190, 180], [260, 120], [350, 75],
  [450, 55], [530, 38], [620, 22], [712, 6], [758, 70], [800, 140], [842, 262], [882, 360], [912, 440], [936, 470],
  [800, 552], [690, 600], [596, 646], [520, 690], [470, 722], [430, 742], [330, 716], [262, 690],
]);

export const LAWN = W([[255, 400], [330, 370], [480, 340], [545, 330], [585, 400], [585, 470], [560, 560], [520, 610], [440, 650], [350, 700], [262, 690], [245, 600], [245, 480]]);
export const EAST_LAWN = W([[730, 335], [850, 300], [885, 420], [790, 510], [735, 505]]);

// The car park: three terraces stepping down toward the lawn. level 1 is the top (north).
const Nf = (t) => [275 + 210 * t, 262 - 67 * t];
const Sf = (t) => [265 + 205 * t, 388 - 88 * t];
function carBand(f0, f1) {
  const ts = [0, 0.25, 0.5, 0.75, 1], out = [];
  for (const t of ts) { const a = Nf(t), b = Sf(t); out.push([a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0]); }
  for (const t of [...ts].reverse()) { const a = Nf(t), b = Sf(t); out.push([a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1]); }
  return W(out);
}
export const CAR_LEVELS = [carBand(0, 0.34), carBand(0.34, 0.67), carBand(0.67, 1)];
export const CAR_PARK = W([[250, 300], [300, 250], [400, 215], [480, 190], [505, 255], [470, 300], [400, 330], [330, 365], [270, 385]]);
// The tree lines that separate the car park levels.
export const CAR_DIVIDERS = [0.34, 0.67].map((f) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const a = Nf(t), b = Sf(t); return w(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }));
export const BANK = [[262, 398], [330, 372], [400, 354], [470, 340], [545, 330]].map((p) => w(p[0], p[1]));

export const BUILDINGS = [
  { id: 'church', name: 'Church and school hall', h: 9, roof: 0x8d97a8, wall: 0xcfc8b8, poly: W([[505, 105], [690, 95], [692, 205], [520, 235]]) },
  { id: 'hall2', name: 'School building', h: 5, roof: 0x8d97a8, wall: 0xcfc8b8, poly: W([[715, 170], [785, 185], [770, 212], [710, 200]]) },
  { id: 'preschool', name: 'Preschool', h: 4.5, roof: 0x7d8696, wall: 0xd8cfbd, poly: W([[712, 275], [800, 272], [800, 330], [712, 330]]) },
  { id: 'annex', name: 'Annex', h: 3.4, roof: 0xb4b2a6, wall: 0xd8cfbd, poly: W([[655, 368], [710, 372], [710, 402], [655, 400]]) },
  { id: 'college', name: 'Aletheia College', h: 7, roof: 0x7d8696, wall: 0xcfc8b8, poly: W([[585, 415], [700, 400], [727, 480], [590, 505]]) },
  { id: 'thrift', name: 'Thrift store', h: 3, roof: 0x8a6a4a, wall: 0xd8cfbd, poly: W([[380, 344], [395, 342], [397, 360], [382, 362]]) },
  { id: 'wendy', name: 'Wendy house', h: 2.4, roof: 0xb04a3a, wall: 0xeee6da, poly: W([[329, 360], [341, 360], [341, 371], [329, 371]]) },
];
export const OUTSIDE = {
  shops: { h: 9, poly: W([[936, 470], [800, 552], [690, 600], [596, 646], [575, 700], [700, 720], [951, 600], [951, 480]]) },
};
export const ROADS = [
  { w: 7 * SCALE, pts: W([[255, 690], [245, 600], [240, 480], [238, 380], [250, 300], [300, 250], [380, 205], [470, 165], [520, 120]]) },
  { w: 12 * SCALE, pts: W([[-60, 585], [150, 650], [260, 705], [430, 775], [560, 830]]) },
];
export const PUTT = { poly: W([[285, 410], [375, 420], [380, 500], [295, 520]]) };
export const ENTRANCE = { pos: w(232, 668), facing: Math.atan2(1, -1) }; // the Memel Rd gate
// Where the LIGGIEfees arch stands, and which way its front faces.
export const GATE = { x: ENTRANCE.pos[0] + 3, z: ENTRANCE.pos[1] + 1, turn: -0.15 };

/* ---------- trees ---------- */
const BELTS = [
  { kind: 'west', n: 150, poly: W([[24, 532], [50, 416], [102, 316], [160, 300], [235, 420], [230, 640], [168, 624], [88, 586]]), pines: 0.55 },
  { kind: 'north', n: 95, poly: W([[102, 316], [130, 260], [190, 180], [260, 120], [350, 75], [450, 55], [470, 100], [380, 140], [300, 190], [230, 250], [160, 300]]), pines: 0.6 },
  { kind: 'se', n: 70, poly: W([[440, 640], [520, 590], [585, 540], [610, 570], [560, 640], [470, 690]]), pines: 0.3 },
];
export const BELT_POLYS = BELTS.map((b) => b.poly);
const SCATTER = [[300, 258], [420, 196], [380, 240], [470, 270], [530, 300], [520, 420], [540, 470], [560, 330], [800, 420], [820, 470], [750, 520], [690, 160], [258, 350], [264, 440], [268, 520], [274, 600], [600, 250], [640, 300], [660, 340], [610, 350], [780, 230], [740, 400], [830, 380]];

export function makeTrees(seed = 11) {
  const rnd = mulberry32(seed), trees = [];
  const inBuilding = (x, z) => BUILDINGS.some((b) => pointInPoly(x, z, b.poly));
  for (const belt of BELTS) {
    const xs = belt.poly.map((p) => p[0]), zs = belt.poly.map((p) => p[1]);
    let k = 0, guard = 0;
    while (k < Math.round(belt.n * SCALE * SCALE) && guard++ < 20000) {
      const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
      if (!pointInPoly(x, z, belt.poly) || inBuilding(x, z) || pointInPoly(x, z, LAWN)) continue;
      const pine = rnd() < belt.pines;
      trees.push({ x, z, kind: pine ? 'pine' : 'broad', h: pine ? 9 + rnd() * 9 : 7 + rnd() * 6, r: 1.6 + rnd() * 1.4 });
      k++;
    }
  }
  for (const p of SCATTER) { const [x, z] = w(p[0], p[1]); if (!inBuilding(x, z)) trees.push({ x, z, kind: rnd() < 0.5 ? 'pine' : 'broad', h: 6 + rnd() * 6, r: 2 + rnd() * 1.2 }); }
  for (const line of CAR_DIVIDERS) { // a tree line between each car park level
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, z0] = line[i], [x1, z1] = line[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 9);
      for (let k = 0; k <= n; k++) { const t = k / (n + 1); trees.push({ x: x0 + (x1 - x0) * t + (rnd() - 0.5) * 2, z: z0 + (z1 - z0) * t + (rnd() - 0.5) * 2, kind: 'broad', h: 5 + rnd() * 3, r: 1.8 + rnd() * 0.8 }); }
    }
  }
  return trees;
}

/* ---------- height field ---------- */
const even = (v) => 2 * Math.round(v / 2);
export const GRID = { cs: 2, x0: even(-230 * SCALE), z0: even(-210 * SCALE), nx: Math.ceil(230 * SCALE), nz: Math.ceil(190 * SCALE) };
const ZN = BOUNDARY.reduce((m, p) => Math.min(m, p[1]), 1e9);
const baseH = (z) => Math.max(-3.5, 3.5 - 0.022 * (z - ZN));
const LAWN_Z0 = LAWN.reduce((m, p) => Math.min(m, p[1]), 1e9);
const LEVEL_H = [3.4, 3.0, 2.6];

function blur(src, nx, nz, passes) {
  let a = src, b = new Float32Array(src.length);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let s = 0, c = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < nz) { s += a[jj * nx + ii]; c++; } }
      b[j * nx + i] = s / c;
    }
    [a, b] = [b, a];
  }
  return a;
}

export function makeTerrain() {
  const { cs, x0, z0, nx, nz } = GRID;
  const raw = new Float32Array((nx + 1) * (nz + 1)), N1 = nx + 1;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * cs, z = z0 + j * cs;
    let h = baseH(z);
    if (pointInPoly(x, z, LAWN)) h = -0.004 * (z - LAWN_Z0);
    else for (let l = 0; l < 3; l++) if (pointInPoly(x, z, CAR_LEVELS[l])) h = LEVEL_H[l];
    raw[j * N1 + i] = h;
  }
  const H = blur(raw, N1, nz + 1, 2);
  return { H, N1, heightAt(x, z) {
    const fx = (x - x0) / cs, fz = (z - z0) / cs;
    const i = Math.max(0, Math.min(nx - 1, Math.floor(fx))), j = Math.max(0, Math.min(nz - 1, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - i)), tz = Math.max(0, Math.min(1, fz - j));
    const a = H[j * N1 + i], b = H[j * N1 + i + 1], c = H[(j + 1) * N1 + i], d = H[(j + 1) * N1 + i + 1];
    return a * (1 - tx) * (1 - tz) + b * tx * (1 - tz) + c * (1 - tx) * tz + d * tx * tz;
  } };
}

/* ---------- placement grid ---------- */
// ground[] : 0 outside, 1 buildable, 2 blocked by something fixed (building, tree, putt-putt), 3 too steep (the bank)
export function makeSite(seed = 11) {
  const terrain = makeTerrain(), trees = makeTrees(seed), { cs, x0, z0, nx, nz } = GRID;
  const ground = new Uint8Array(nx * nz), slope = new Float32Array(nx * nz), reason = new Array(nx * nz);
  const cx = (i) => x0 + (i + 0.5) * cs, cz = (j) => z0 + (j + 0.5) * cs;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = cx(i), z = cz(j), k = j * nx + i;
    const dx = terrain.heightAt(x + cs, z) - terrain.heightAt(x - cs, z), dz = terrain.heightAt(x, z + cs) - terrain.heightAt(x, z - cs);
    slope[k] = Math.hypot(dx, dz) / (2 * cs);
    if (!pointInPoly(x, z, BOUNDARY)) { ground[k] = 0; reason[k] = 'Outside the property'; continue; }
    ground[k] = 1;
  }
  const block = (x, z, rad, why) => {
    const i0 = Math.floor((x - rad - x0) / cs), i1 = Math.floor((x + rad - x0) / cs), j0 = Math.floor((z - rad - z0) / cs), j1 = Math.floor((z + rad - z0) / cs);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      if (Math.hypot(cx(i) - x, cz(j) - z) <= rad + cs * 0.5 && ground[j * nx + i] === 1) { ground[j * nx + i] = 2; reason[j * nx + i] = why; }
    }
  };
  for (const b of BUILDINGS) {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; if (ground[k] !== 1) continue;
      const x = cx(i), z = cz(j);
      if (pointInPoly(x, z, b.poly) || [[-cs, 0], [cs, 0], [0, -cs], [0, cs]].some(([a, c]) => pointInPoly(x + a, z + c, b.poly))) { ground[k] = 2; reason[k] = b.name; }
    }
  }
  for (const t of trees) block(t.x, t.z, Math.min(1.1, t.r * 0.5), 'A tree is in the way');
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = cx(i), z = cz(j);
    if (ground[k] === 1 && pointInPoly(x, z, PUTT.poly)) { ground[k] = 2; reason[k] = 'The putt-putt course'; }
    if (ground[k] === 1 && slope[k] > 0.3) { ground[k] = 3; reason[k] = 'The bank is too steep to build on'; }
  }
  const gate = ENTRANCE.pos;
  block(gate[0], gate[1], 4, 'Keep the entrance clear');
  return { terrain, trees, ground, slope, reason, cs, x0, z0, nx, nz, cellCentre: (i, j) => [cx(i), cz(j)], cellAt: (x, z) => [Math.floor((x - x0) / cs), Math.floor((z - z0) / cs)] };
}
