// How guests get about. Each one follows a smoothed route that only crosses free squares, so nobody
// ever has to be put back. Pure maths, no DOM, no three.js.
const FAR = 1e9;

export function createNav({ walk, nx, nz, x0, z0, cs }) {
  const fields = new Map();
  const cellOf = (x, z) => [Math.floor((x - x0) / cs), Math.floor((z - z0) / cs)];
  const centre = (i, j) => [x0 + (i + 0.5) * cs, z0 + (j + 0.5) * cs];
  const inside = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz;
  const freeCell = (i, j) => inside(i, j) && walk[j * nx + i] === 1;
  const free = (x, z) => freeCell(...cellOf(x, z));

  function nearestFree(x, z) {
    const [i, j] = cellOf(x, z);
    for (let r = 0; r < 40; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) === r && freeCell(i + di, j + dj)) return centre(i + di, j + dj);
    }
    return null;
  }

  // Steps from every square to the goal square (breadth-first, never cutting a blocked corner).
  function field(gi, gj) {
    const key = gj * nx + gi;
    if (fields.has(key)) return fields.get(key);
    const d = new Float32Array(nx * nz).fill(FAR), q = new Int32Array(nx * nz);
    let h = 0, t = 0;
    d[key] = 0; q[t++] = key;
    while (h < t) {
      const k = q[h++], i = k % nx, j = (k / nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj;
        if (!freeCell(a, b) || d[b * nx + a] <= d[k] + 1) continue;
        if (di && dj && (!freeCell(a, j) || !freeCell(i, b))) continue;
        d[b * nx + a] = d[k] + 1; q[t++] = b * nx + a;
      }
    }
    if (fields.size > 200) fields.clear();
    fields.set(key, d);
    return d;
  }

  // Can someone walk straight from a to b, with a little shoulder room?
  function clear(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.25));
    const ox = L ? (-(b[1] - a[1]) / L) * 0.3 : 0, oz = L ? ((b[0] - a[0]) / L) * 0.3 : 0;
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
      if (!free(x, z) || !free(x + ox, z + oz) || !free(x - ox, z - oz)) return false;
    }
    return true;
  }

  // Waypoints from a point in a free square to another, or null when there is no way through.
  function route(from, to) {
    let [i, j] = cellOf(...from);
    const [gi, gj] = cellOf(...to);
    if (!freeCell(i, j) || !freeCell(gi, gj)) return null;
    const d = field(gi, gj);
    if (d[j * nx + i] >= FAR) return null;
    const cells = [centre(i, j)];
    while (i !== gi || j !== gj) {
      let best = d[j * nx + i], bi = i, bj = j;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj;
        if (!freeCell(a, b) || (di && dj && (!freeCell(a, j) || !freeCell(i, b)))) continue;
        const v = d[b * nx + a];
        // equal step counts: prefer the square nearer the goal, which keeps routes direct
        if (v < best || (v === best && bi !== i && bj !== j && (!di || !dj))) { best = v; bi = a; bj = b; }
      }
      i = bi; j = bj;
      cells.push(centre(i, j));
    }
    const pts = [...cells, to], out = [];
    let at = from, k = 0;
    while (k < pts.length) {
      let far = k;
      while (far + 1 < pts.length && clear(at, pts[far + 1])) far++;
      at = pts[far]; out.push(at); k = far + 1;
    }
    return out;
  }

  return { route, clear, free, nearestFree, cellOf };
}

const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

export function newWalker(rng = Math.random) {
  return { x: 0, z: 0, h: rng() * 6.28, sp: 0.9 + rng() * 0.6, v: 0, path: null, poi: null, dwell: 0, left: 0, fade: 0, state: 'new' };
}

// pois: { x, z, w, dwell: [min, max], face?: [x, z] }. exit: the gate.
export function createRoutine(nav, pois, exit, rng = Math.random) {
  const rnd = (a, b) => a + rng() * (b - a);
  const pick = () => {
    let r = rng() * pois.reduce((s, p) => s + p.w, 0);
    for (const p of pois) { r -= p.w; if (r <= 0) return p; }
    return pois[pois.length - 1];
  };
  // a spot of one's own near the place, so people do not stack up
  const spotNear = (p, r = 4) => nav.nearestFree(p.x + rnd(-r, r), p.z + rnd(-r, r));

  function head(g, poi) {
    for (let tries = 0; tries < 4; tries++) {
      const to = spotNear(poi, poi === exit ? 2 : 4), path = to && nav.route([g.x, g.z], to);
      if (path) { g.poi = poi; g.path = path; g.state = 'walk'; return true; }
      if (poi !== exit) poi = pick();
    }
    g.path = null; g.state = 'dwell'; g.dwell = rnd(2, 5); // boxed in: wait and try again
    return false;
  }

  function enter(g, scatter) {
    const p = scatter ? spotNear(pick(), 8) : spotNear(exit, 3);
    if (!p) return;
    [g.x, g.z] = p; g.v = 0; g.fade = scatter ? 1 : 0; g.left = 2 + Math.floor(rng() * 4);
    head(g, pick());
  }

  function step(g, dt) {
    if (g.state === 'new') enter(g, rng() < 0.7);
    if (g.state === 'gone') { g.dwell -= dt; if (g.dwell <= 0) enter(g, false); return; }
    if (g.state === 'leaving') { g.fade -= dt; if (g.fade <= 0) { g.fade = 0; g.state = 'gone'; g.dwell = rnd(1, 8); } return; }
    g.fade = Math.min(1, g.fade + dt);
    if (g.state === 'dwell') {
      g.v = 0;
      if (g.poi?.face) g.h = turn(g.h, Math.atan2(g.poi.face[0] - g.x, g.poi.face[1] - g.z), dt * 3);
      g.dwell -= dt;
      if (g.dwell <= 0) { g.left--; head(g, g.left > 0 ? pick() : exit); }
      return;
    }
    if (g.state !== 'walk') return;
    g.v = Math.min(g.sp, g.v + dt * 1.5);
    let move = g.v * dt;
    while (move > 0 && g.path.length) {
      const [tx, tz] = g.path[0], dx = tx - g.x, dz = tz - g.z, L = Math.hypot(dx, dz);
      if (L <= move) { g.x = tx; g.z = tz; move -= L; g.path.shift(); }
      else { g.x += (dx / L) * move; g.z += (dz / L) * move; g.h = turn(g.h, Math.atan2(dx, dz), dt * 7); move = 0; }
    }
    if (!g.path.length) {
      if (g.poi === exit) g.state = 'leaving';
      else { g.state = 'dwell'; g.dwell = rnd(...g.poi.dwell); }
    }
  }

  // After the layout changes: step out of anything now built on top, and plan again.
  function replan(g) {
    if (g.state === 'new' || g.state === 'gone' || g.state === 'leaving') return;
    if (!nav.free(g.x, g.z)) { const p = nav.nearestFree(g.x, g.z); if (p) { [g.x, g.z] = p; g.fade = 0; } }
    head(g, pick());
  }

  return { step, replan };
}
