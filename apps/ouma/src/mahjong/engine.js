import { rng, shuffle } from '../shared/random.js';

/* Mahjong solitaire rules. Pure functions: every change returns a new state.

   Positions are in half-tile units: a tile at (x, y, z) covers x..x+2 and y..y+2 on layer z, so tiles can sit
   half a tile apart. A tile is free when nothing on the layer above overlaps it and at least one of its left
   and right sides is open. Two free tiles of the same kind come off together. Any two flowers match each other,
   and so do any two seasons.

   A state is { tiles: [{ id, x, y, z, kind, gone }], seed, tall, removed, shuffles }. */

/* The classic turtle: 87 + 36 + 16 + 4 + 1 = 144 positions. */
export function turtle() {
  const p = [];
  const row = (y, from, to, z = 0) => { for (let x = from; x <= to; x += 2) p.push({ x, y, z }); };
  row(0, 2, 24); row(2, 6, 20); row(4, 4, 22); row(6, 2, 24);
  row(8, 2, 24); row(10, 4, 22); row(12, 6, 20); row(14, 2, 24);
  p.push({ x: 0, y: 7, z: 0 }, { x: 26, y: 7, z: 0 }, { x: 28, y: 7, z: 0 });
  for (let y = 2; y <= 12; y += 2) row(y, 8, 18, 1);
  for (let y = 4; y <= 10; y += 2) row(y, 10, 16, 2);
  for (let y = 6; y <= 8; y += 2) row(y, 12, 14, 3);
  p.push({ x: 13, y: 7, z: 4 });
  return p;
}

/* A portrait screen gets a tower instead: seven tiles wide, so on a phone they come out about half as big again
   as on a turned turtle. 56 + 40 + 30 + 12 + 6 = 144 positions. */
export function tower() {
  const p = [];
  const block = (x0, x1, y0, y1, z) => { for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) p.push({ x, y, z }); };
  block(0, 12, 0, 14, 0);
  block(2, 10, 0, 14, 1);
  block(2, 10, 2, 12, 2);
  block(4, 8, 4, 10, 3);
  block(5, 7, 5, 9, 4);
  return p;
}

export const layout = tall => (tall ? tower() : turtle());

/* 34 kinds four times each, plus four flowers and four seasons: 144 tiles. */
export const SUITED = ['d', 'b', 'c']; // dots, bamboo, characters
export const HONOURS = ['wE', 'wS', 'wW', 'wN', 'dR', 'dG', 'dW'];
export function tileSet() {
  const kinds = [];
  for (const s of SUITED) for (let n = 1; n <= 9; n++) for (let k = 0; k < 4; k++) kinds.push(s + n);
  for (const h of HONOURS) for (let k = 0; k < 4; k++) kinds.push(h);
  for (let n = 1; n <= 4; n++) kinds.push('f' + n, 's' + n);
  return kinds;
}

export const matchKey = kind => (kind[0] === 'f' || kind[0] === 's' ? kind[0] : kind);
export const matches = (a, b) => a.id !== b.id && matchKey(a.kind) === matchKey(b.kind);

const overlaps = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

export function isFree(tiles, t) {
  if (t.gone) return false;
  let left = false, right = false;
  for (const u of tiles) {
    if (u.gone || u === t) continue;
    if (u.z === t.z + 1 && overlaps(u, t)) return false;
    if (u.z === t.z && Math.abs(u.y - t.y) < 2) {
      if (u.x === t.x - 2) left = true;
      else if (u.x === t.x + 2) right = true;
    }
  }
  return !(left && right);
}

export const freeTiles = tiles => tiles.filter(t => isFree(tiles, t));

/* Every pair that can come off right now. */
export function openPairs(tiles) {
  const free = freeTiles(tiles), out = [];
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (matches(free[i], free[j])) out.push([free[i], free[j]]);
  return out;
}

/* Builds a winnable arrangement: take pairs of positions off the board while they are free, in a random order,
   and give each pair a matching pair of kinds. Playing those pairs in that order then clears the board.
   Returns the tiles and that order, or null when this attempt boxed itself in. */
function arrange(positions, pairs, random) {
  const live = positions.map((p, i) => ({ ...p, id: i, kind: null, gone: false }));
  const order = [];
  shuffle(pairs, random);
  for (let k = 0; k < pairs.length; k++) {
    const free = shuffle(freeTiles(live), random);
    if (free.length < 2) return null;
    const [a, b] = free;
    a.kind = pairs[k][0]; b.kind = pairs[k][1];
    a.gone = b.gone = true;
    order.push([a.id, b.id]);
  }
  return { tiles: live.map(t => ({ ...t, gone: false })), order };
}

/* Group kinds into matching pairs (flowers with flowers, seasons with seasons). */
function pairUp(kinds) {
  const groups = new Map();
  for (const k of kinds) { const m = matchKey(k); groups.set(m, [...(groups.get(m) || []), k]); }
  const pairs = [];
  for (const g of groups.values()) for (let i = 0; i + 1 < g.length; i += 2) pairs.push([g[i], g[i + 1]]);
  return pairs;
}

export function dealWithOrder(seed, tall = false) {
  const random = rng(seed);
  const positions = layout(tall);
  for (let attempt = 0; attempt < 500; attempt++) {
    const got = arrange(positions, pairUp(tileSet()), random);
    if (got) return { state: { tiles: got.tiles, seed, tall, removed: 0, shuffles: 0 }, order: got.order };
  }
  throw new Error('Could not deal');
}

export const deal = (seed, tall = false) => dealWithOrder(seed, tall).state;

export function remove(state, a, b) {
  const ta = state.tiles[a], tb = state.tiles[b];
  if (!ta || !tb || a === b || !isFree(state.tiles, ta) || !isFree(state.tiles, tb) || !matches(ta, tb)) return null;
  const tiles = state.tiles.slice();
  tiles[a] = { ...ta, gone: true };
  tiles[b] = { ...tb, gone: true };
  return { ...state, tiles, removed: state.removed + 1 };
}

/* Mix up the tiles still on the table. It tries to leave a winnable board, and falls back to any order that
   leaves at least one open pair. */
export function reshuffle(state, seed = state.seed + state.shuffles + 1) {
  const random = rng(seed * 7919 + 13);
  const live = state.tiles.filter(t => !t.gone);
  const positions = live.map(({ x, y, z }) => ({ x, y, z }));
  let placed = null;
  for (let attempt = 0; attempt < 300 && !placed; attempt++) {
    const got = arrange(positions, pairUp(live.map(t => t.kind)), random);
    if (got) placed = got.tiles.map(t => t.kind);
  }
  if (!placed) {
    for (let attempt = 0; attempt < 300; attempt++) {
      placed = shuffle(live.map(t => t.kind), random);
      const trial = live.map((t, i) => ({ ...t, kind: placed[i] }));
      if (openPairs(trial).length) break;
    }
  }
  const tiles = state.tiles.slice();
  live.forEach((t, i) => { tiles[t.id] = { ...t, kind: placed[i] }; });
  return { ...state, tiles, shuffles: state.shuffles + 1 };
}

export const tilesLeft = state => state.tiles.reduce((n, t) => n + (t.gone ? 0 : 1), 0);
export const isWon = state => tilesLeft(state) === 0;
