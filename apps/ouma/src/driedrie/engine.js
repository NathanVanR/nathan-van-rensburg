import { rng, shuffle } from '../shared/random.js';

/* Drie-drie rules. Pure functions: every change returns a new state.

   A heap of overlapping tiles and six slots. A tile can be taken when nothing lies on it, and it then goes to
   a slot. Three of the same picture in the slots disappear. Clear the heap to win; fill all six slots without
   three alike and you are stuck.

   A state is { seed, pos, kinds, gone, tray, shuffles }. `pos` lists the tiles from the bottom of the heap to
   the top, as { x, y, r } in tile widths plus a small turn in degrees. A tile's id is its place in that list.
   `kinds[id]` is its picture (0 to 9), `gone` holds the ids off the heap, `tray` the ids in the slots. */

/* Ten pictures, nine of each. Chosen for an easy game: more tiles or pictures get stuck far more often. */
export const KINDS = 10, TILES = 90, SLOTS = 6;

const PITCH = 1.1, JITTER = 0.04;

/* A messy heap: layers of a loose grid, each shifted by half a tile or not, with gaps. The numbers are chosen
   so that two tiles either miss each other or overlap by at least a third: there is never a sliver of overlap
   that blocks a tile without being easy to see. */
export function heap(random, tall) {
  const [cols, rows] = tall ? [5, 7] : [9, 4];
  const wobble = () => (random() * 2 - 1) * JITTER;
  const pos = [];
  let last = -1;
  while (pos.length < TILES) {
    let shift = pos.length ? Math.floor(random() * 4) : 0;
    if (shift === last) shift = (shift + 1) % 4;
    last = shift;
    const sx = shift & 1, sy = shift >> 1, cells = [];
    for (let j = 0; j < rows - sy; j++) for (let i = 0; i < cols - sx; i++) cells.push([i + sx / 2, j + sy / 2]);
    const keep = pos.length ? Math.ceil(cells.length * 0.85) : cells.length;
    for (const [i, j] of shuffle(cells, random).slice(0, Math.min(keep, TILES - pos.length))) {
      pos.push({ x: +(i * PITCH + wobble()).toFixed(3), y: +(j * PITCH + wobble()).toFixed(3), r: +(random() * 6 - 3).toFixed(1) });
    }
  }
  return pos;
}

/* For each tile, the tiles lying on it. The heap never changes during a game, so this is worked out once. */
const covers = new WeakMap();
export function above(pos) {
  if (!covers.has(pos)) {
    covers.set(pos, pos.map((a, i) => {
      const out = [];
      for (let j = i + 1; j < pos.length; j++) if (Math.abs(pos[j].x - a.x) < 1 && Math.abs(pos[j].y - a.y) < 1) out.push(j);
      return out;
    }));
  }
  return covers.get(pos);
}

const openIds = (pos, gone) => pos.map((_, i) => i).filter(i => !gone.has(i) && above(pos)[i].every(j => gone.has(j)));
export const freeTiles = s => openIds(s.pos, new Set(s.gone));

/* Gives out pictures so that the heap can be cleared: take tiles off in a legal order, and give each three in
   a row the same picture. Where it can, a three is open all at once, which makes for a kinder game. Something always lies on top, so this can not get stuck. */
function arrange(pos, gone, threes, random) {
  const off = new Set(gone), kinds = {}, order = [];
  for (const k of shuffle(threes, random)) {
    const seen = shuffle(openIds(pos, off), random);
    for (let n = 0; n < 3; n++) {
      const id = seen.length >= 3 ? seen[n] : openIds(pos, off)[0];
      kinds[id] = k;
      off.add(id);
      order.push(id);
    }
  }
  return { kinds, order };
}

export function dealWithOrder(seed, tall = true) {
  const random = rng(seed), pos = heap(random, tall);
  const { kinds, order } = arrange(pos, [], Array.from({ length: TILES / 3 }, (_, i) => i % KINDS), random);
  return { state: { seed, pos, kinds: pos.map((_, i) => kinds[i]), gone: [], tray: [], shuffles: 0 }, order };
}
export const deal = (seed, tall) => dealWithOrder(seed, tall).state;

export const tilesLeft = s => s.pos.length - s.gone.length;
export const isWon = s => tilesLeft(s) === 0;
export const isStuck = s => s.tray.length >= SLOTS;

/* Take a tile. It lands next to its own kind, and three alike disappear. `full` is the slots as they were with
   the new tile in place, before a three was cleared, so the screen can show it. Null when it can not be taken. */
export function take(s, id) {
  if (isStuck(s) || !freeTiles(s).includes(id)) return null;
  const k = s.kinds[id], full = s.tray.slice();
  let at = full.length;
  full.forEach((t, i) => { if (s.kinds[t] === k) at = i + 1; });
  full.splice(at, 0, id);
  const same = full.filter(t => s.kinds[t] === k), three = same.length === 3;
  return { state: { ...s, gone: [...s.gone, id], tray: three ? full.filter(t => s.kinds[t] !== k) : full }, full, three };
}

/* Put the tiles in the slots back where they came from and mix up the whole heap. What is left is then always
   whole threes, so the result can always be won. */
export function reshuffle(s, seed = s.seed + s.shuffles + 1) {
  const random = rng(seed * 7919 + 13);
  const inTray = new Set(s.tray), gone = s.gone.filter(i => !inTray.has(i)), off = new Set(gone);
  const count = Array(KINDS).fill(0);
  s.kinds.forEach((k, i) => { if (!off.has(i)) count[k]++; });
  const { kinds } = arrange(s.pos, gone, count.flatMap((n, k) => Array(n / 3).fill(k)), random);
  return { ...s, gone, tray: [], kinds: s.kinds.map((k, i) => kinds[i] ?? k), shuffles: s.shuffles + 1 };
}

/* The tiles to take next: the three that needs the least digging and still fits in the slots. Returns the ones
   that can be taken now, or null when no three fits. */
export function hint(s) {
  const gone = new Set(s.gone), up = above(s.pos);
  const dig = id => {
    const set = new Set([id]);
    for (const i of set) for (const j of up[i]) if (!gone.has(j)) set.add(j);
    return set;
  };
  let best = null;
  for (let k = 0; k < KINDS; k++) {
    const need = 3 - s.tray.filter(t => s.kinds[t] === k).length;
    const digs = s.kinds.flatMap((q, i) => (q === k && !gone.has(i) ? [dig(i)] : [])).sort((a, b) => a.size - b.size);
    if (digs.length < need) continue;
    const all = new Set(digs.slice(0, need).flatMap(d => [...d]));
    if (s.tray.length + all.size <= SLOTS && (!best || all.size < best.size)) best = all;
  }
  return best && freeTiles(s).filter(i => best.has(i));
}
