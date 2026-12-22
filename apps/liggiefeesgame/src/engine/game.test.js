import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSite, w } from './map.js';
import { ITEMS, ITEM } from './catalog.js';
import { newGame, place, sell, canPlace, evaluate, cash, reposition, anchorAt, serialize, deserialize, fitToMap, REFUND, cellsOf } from './game.js';

const site = makeSite();
const [lx, lz] = w(430, 560); // open lawn
const spot = (type, dx = 0, dz = 0, rot = 0, g = newGame()) => findSpot(type, lx + dx, lz + dz, rot, g);
// Nearest anchor to a point where the item can really be built.
function findSpot(type, x, z, rot, g) {
  const [a, b] = anchorAt(site, type, x, z, rot);
  for (let r = 0; r < 40; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    if (canPlace(site, g, type, a + di, b + dj, rot).ok) return [a + di, b + dj];
  }
  throw new Error('no spot for ' + type);
}

test('every catalogue item has sensible numbers', () => {
  for (const it of ITEMS) {
    assert.ok(it.cost > 0 && it.w >= 1 && it.d >= 1, it.id);
    assert.ok(it.name && it.blurb && it.icon, it.id);
  }
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
});

test('placing costs money, selling refunds most of it', () => {
  let g = newGame();
  const [ix, iz] = spot('tree_m');
  const r = place(site, g, 'tree_m', ix, iz, 0);
  assert.ok(r.ok, r.why);
  assert.equal(cash(r.state), cash(g) - ITEM.tree_m.cost);
  const s = sell(r.state, r.uid);
  assert.equal(s.items.length, 0);
  assert.equal(cash(s), cash(g) - ITEM.tree_m.cost + Math.round(ITEM.tree_m.cost * REFUND));
});

test('you cannot overspend, overlap, or build on a building or the bank', () => {
  let g = { ...newGame(), budget: 5000 };
  const [ix, iz] = spot('tree_s');
  assert.equal(place(site, g, 'tree_l', ix, iz, 0).why, 'Not enough budget');
  g = newGame();
  g = place(site, g, 'tree_s', ix, iz, 0).state;
  assert.equal(place(site, g, 'tree_s', ix, iz, 0).why, 'Something is already here');
  const [bx, bz] = w(600, 460);
  const [a, b] = anchorAt(site, 'tree_s', bx, bz, 0);
  assert.equal(canPlace(site, g, 'tree_s', a, b, 0).ok, false);
  const [kx, kz] = w(330, 372); // on the bank
  const [c, d] = anchorAt(site, 'tree_s', kx, kz, 0);
  assert.equal(canPlace(site, g, 'tree_s', c, d, 0).ok, false);
});

test('rotation swaps the footprint and moving is free', () => {
  let g = newGame();
  const [ix, iz] = spot('stage');
  const r = place(site, g, 'stage', ix, iz, 0);
  assert.ok(r.ok, r.why);
  const [jx, jz] = spot('stage', 30, 0, 1, r.state);
  const m = reposition(site, r.state, r.uid, jx, jz, 1);
  assert.ok(m.ok, m.why);
  assert.equal(m.state.spent, r.state.spent);
  assert.equal(m.state.items[0].rot, 1);
});

test('more lights and more food make a better festival', () => {
  const empty = evaluate(newGame());
  let g = newGame(), x = 0;
  for (const t of ['tree_l', 'tunnel', 'tree_m']) { const [i, j] = spot(t, x, 0, 0, g); const r = place(site, g, t, i, j, 0); assert.ok(r.ok, t + r.why); g = r.state; x += 30; }
  const lit = evaluate(g);
  assert.ok(lit.rating > empty.rating + 100);
  const [fi, fj] = spot('slush', -40, 20, 0, g);
  const withFood = evaluate(place(site, g, 'slush', fi, fj, 0).state);
  assert.ok(withFood.parts.food > lit.parts.food);
  assert.ok(withFood.guests >= lit.guests);
});

test('a sensible layout raises money; an empty site does not', () => {
  const empty = evaluate(newGame());
  assert.ok(empty.net < 20000);
  let g = newGame(), n = 0;
  const wants = ['tree_l', 'candycane', 'candycane', 'candycane', 'tunnel', 'slush', 'roosterkoek', 'icecream', 'coffee', 'toilets', 'bench', 'bench', 'stage', 'santa'];
  for (const t of wants) {
    for (let k = 0; k < 40; k++) {
      const a = findSpot(t, lx + ((n * 23) % 120) - 60, lz + ((n * 13) % 70) - 35, 0, g); n++;
      const r = place(site, g, t, a[0], a[1], 0);
      if (r.ok) { g = r.state; break; }
    }
  }
  const e = evaluate(g);
  assert.ok(g.items.length >= 12, 'items placed ' + g.items.length);
  assert.ok(e.net > 100000 && e.net > empty.net * 5, `net ${e.net}`);
  assert.ok(e.rating > 350 && e.rating <= 1000, `rating ${e.rating}`);
});

test('saving and loading a layout round-trips', () => {
  let g = newGame();
  const [i, j] = spot('santa');
  g = place(site, g, 'santa', i, j, 0).state;
  assert.deepEqual(deserialize(serialize(g)), g);
  assert.equal(deserialize('nonsense'), null);
});

test('a layout saved on the life-size map moves onto the smaller one', () => {
  // a tree on the open lawn and a path point, as the old map stored them
  const old = { v: 1, mode: 'real', budget: 400000, spent: 22000, next: 2, items: [{ uid: 1, type: 'tree_m', ix: 100, iz: 130, rot: 0 }], path: [[-40, 40]] };
  const g = fitToMap(site, old);
  assert.equal(g.items.length, 1);
  assert.ok(canPlace(site, g, 'tree_m', g.items[0].ix, g.items[0].iz, 0, 1).ok);
  assert.equal(g.spent, 22000);
  assert.equal(g.path[0][0], -40 * g.scale);
  assert.equal(fitToMap(site, g), g);
});

test('items can be turned to the diagonals', () => {
  // A one-wide string of lights turned 45 degrees is a corner-to-corner line.
  const line = cellsOf('stringwarm', 10, 10, 0.5);
  assert.equal(line.length, 3);
  assert.equal(new Set(line.map(([i, j]) => i - j)).size, 1);
  const other = cellsOf('stringwarm', 10, 10, 1.5);
  assert.equal(new Set(other.map(([i, j]) => i + j)).size, 1);
  // Every item still blocks something at every angle.
  for (const it of ITEMS) for (let rot = 0; rot < 4; rot += 0.5) assert.ok(cellsOf(it.id, 10, 10, rot).length > 0, it.id + ' ' + rot);
  const [ix, iz] = spot('stage', 0, 0, 0.5);
  const r = place(site, newGame(), 'stage', ix, iz, 0.5);
  assert.ok(r.ok, r.why);
  assert.equal(deserialize(serialize(r.state)).items[0].rot, 0.5);
  assert.equal(canPlace(site, r.state, 'stage', ix, iz, 0.5).ok, false);
});
