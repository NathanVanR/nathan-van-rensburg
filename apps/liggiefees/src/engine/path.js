// The visitor's own walking line: a list of [x, z] points in world metres. Pure maths, no DOM, no three.js.
import { BOUNDARY, BUILDINGS, pointInPoly } from './map.js';

// Why a straight stretch from a to b cannot be walked, or '' when it can. Attractions and trees do not block.
export function blockedBy(a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let k = 1; k <= n; k++) {
    const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
    const hit = BUILDINGS.find((q) => pointInPoly(x, z, q.poly));
    if (hit) return `The line would go through: ${hit.name}`;
    if (!pointInPoly(x, z, BOUNDARY)) return 'Keep the line on the property';
  }
  return '';
}

export function pathLength(path) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return L;
}

// The point s metres along the line, held at either end.
export function pointAt(path, s) {
  let left = Math.max(0, s);
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], L = Math.hypot(bx - ax, bz - az);
    if (L > 0 && left <= L) return [ax + ((bx - ax) * left) / L, az + ((bz - az) * left) / L];
    left -= L;
  }
  return [...path[path.length - 1]];
}
