// Route-finding over the valley grid: people follow smoothed routes that only cross free squares.
// Adapted from the LIGGIEfees game. Pure maths, no DOM, no three.js.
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

  // Which squares can be stepped to from each square, worked out once: up to eight each, -1 marks the end.
  const next = new Int32Array(nx * nz * 8).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let n = (j * nx + i) * 8; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if ((!di && !dj) || !freeCell(a, b) || (di && dj && (!freeCell(a, j) || !freeCell(i, b)))) continue; next[n++] = b * nx + a; } }

  // Steps from every square to the goal square (breadth-first, never cutting a blocked corner).
  function field(gi, gj) {
    const key = gj * nx + gi;
    if (fields.has(key)) return fields.get(key);
    const d = new Float32Array(nx * nz).fill(FAR), q = new Int32Array(nx * nz);
    let h = 0, t = 0;
    d[key] = 0; q[t++] = key;
    while (h < t) {
      const k = q[h++], v = d[k] + 1;
      for (let n = k * 8, e = n + 8; n < e && next[n] >= 0; n++) if (d[next[n]] > v) { d[next[n]] = v; q[t++] = next[n]; }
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
