import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, SLOTS, TILES, above, deal, dealWithOrder, freeTiles, hint, isStuck, isWon, reshuffle, take, tilesLeft } from './engine.js';

const kindCounts = s => {
  const c = Array(KINDS).fill(0), gone = new Set(s.gone);
  s.kinds.forEach((k, i) => { if (!gone.has(i)) c[k]++; });
  return c;
};
/* Tiles side by side, none covered. */
const flat = kinds => ({ seed: 1, pos: kinds.map((_, i) => ({ x: i * 2, y: 0, r: 0 })), kinds, gone: [], tray: [], shuffles: 0 });

test('every picture appears nine times, on a tall and a wide screen', () => {
  for (const tall of [true, false]) {
    const s = deal(3, tall);
    assert.equal(s.pos.length, TILES);
    assert.deepEqual(kindCounts(s), Array(KINDS).fill(9));
  }
});

test('tiles miss each other or clearly overlap', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { pos } = deal(seed, seed % 2 === 0);
    above(pos).forEach((list, i) => list.forEach(j => {
      assert.ok(1 - Math.abs(pos[i].x - pos[j].x) > 0.33 && 1 - Math.abs(pos[i].y - pos[j].y) > 0.33);
    }));
  }
});

test('a covered tile can not be taken', () => {
  const s = { ...flat([0, 0]), pos: [{ x: 0, y: 0, r: 0 }, { x: 0.5, y: 0.5, r: 0 }] };
  assert.deepEqual(freeTiles(s), [1]);
  assert.equal(take(s, 0), null);
  assert.deepEqual(freeTiles(take(s, 1).state), [0]);
});

test('three alike disappear, even when they were not next to each other', () => {
  let s = flat([0, 1, 0, 0]);
  for (const i of [0, 1, 2]) s = take(s, i).state;
  assert.deepEqual(s.tray, [0, 2, 1]);
  const last = take(s, 3);
  assert.ok(last.three);
  assert.deepEqual(last.full, [0, 2, 3, 1]);
  assert.deepEqual(last.state.tray, [1]);
});

test('six without a three is stuck, but a three on the sixth is not', () => {
  let s = flat([0, 1, 2, 3, 4, 5, 6]);
  for (let i = 0; i < SLOTS; i++) s = take(s, i).state;
  assert.ok(isStuck(s));
  assert.equal(take(s, 6), null);
  let t = flat([0, 0, 1, 2, 3, 0]);
  for (let i = 0; i < SLOTS; i++) t = take(t, i).state;
  assert.ok(!isStuck(t));
  assert.equal(t.tray.length, 3);
});

test('every deal can be won', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let { state, order } = dealWithOrder(seed, seed % 2 === 0);
    for (const id of order) state = take(state, id).state;
    assert.ok(isWon(state));
  }
});

test('the same seed deals the same game', () => {
  assert.deepEqual(deal(5), deal(5));
  assert.notDeepEqual(deal(5).kinds, deal(6).kinds);
});

test('a reshuffle empties the slots, keeps whole threes, and keeps going to the end', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let s = deal(seed);
    while (!isStuck(s)) s = take(s, freeTiles(s)[0]).state;
    const r = reshuffle(s);
    assert.equal(r.tray.length, 0);
    assert.equal(tilesLeft(r), tilesLeft(s) + SLOTS);
    assert.ok(kindCounts(r).every(n => n % 3 === 0));
  }
});

test('following the hints, with a shuffle when there is none, wins', () => {
  for (let seed = 1; seed <= 40; seed++) {
    let s = deal(seed);
    for (let n = 0; !isWon(s); n++) {
      assert.ok(n < 2000);
      const h = hint(s);
      s = h ? take(s, h[0]).state : reshuffle(s);
    }
  }
});
