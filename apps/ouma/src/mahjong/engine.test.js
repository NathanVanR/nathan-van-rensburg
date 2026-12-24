import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turtle, tower, layout, tileSet, matchKey, isFree, openPairs, dealWithOrder, deal, remove, reshuffle, tilesLeft, isWon } from './engine.js';

const T = (id, x, y, z, kind = 'd1') => ({ id, x, y, z, kind, gone: false });

test('both layouts have 144 distinct positions and the tile set has 144 tiles', () => {
  for (const p of [turtle(), tower()]) {
    assert.equal(p.length, 144);
    assert.equal(new Set(p.map(q => `${q.x},${q.y},${q.z}`)).size, 144);
  }
  assert.equal(tileSet().length, 144);
  assert.equal(layout(true).length, 144);
});

test('flowers match flowers and seasons match seasons', () => {
  assert.equal(matchKey('f1'), matchKey('f4'));
  assert.equal(matchKey('s2'), matchKey('s3'));
  assert.notEqual(matchKey('f1'), matchKey('s1'));
  assert.equal(matchKey('d5'), 'd5');
});

test('a tile is free with one side open and nothing on top', () => {
  const row = [T(0, 0, 0, 0), T(1, 2, 0, 0), T(2, 4, 0, 0)];
  assert.ok(isFree(row, row[0]));
  assert.ok(!isFree(row, row[1]));
  assert.ok(isFree(row, row[2]));
  const covered = [T(0, 0, 0, 0), T(1, 1, 1, 1)];
  assert.ok(!isFree(covered, covered[0]));
  assert.ok(isFree(covered, covered[1]));
});

test('a half-step end tile blocks the rows it touches', () => {
  const tiles = [T(0, 0, 7, 0), T(1, 2, 6, 0), T(2, 4, 6, 0), T(3, 2, 8, 0), T(4, 4, 8, 0)];
  assert.ok(!isFree(tiles, tiles[1]));
  assert.ok(!isFree(tiles, tiles[3]));
});

test('the same seed deals the same game', () => {
  assert.deepEqual(deal(5).tiles.map(t => t.kind), deal(5).tiles.map(t => t.kind));
  assert.notDeepEqual(deal(5).tiles.map(t => t.kind), deal(6).tiles.map(t => t.kind));
});

test('every deal can be won: its own order clears the board, wide and tall', () => {
  for (const tall of [false, true]) {
    for (const seed of [1, 2, 3, 20261210, 987654]) {
      const { state, order } = dealWithOrder(seed, tall);
      assert.equal(state.tiles.filter(t => t.kind).length, 144);
      let s = state;
      for (const [a, b] of order) {
        const next = remove(s, a, b);
        assert.ok(next, `seed ${seed}: pair ${a},${b} should come off`);
        s = next;
      }
      assert.ok(isWon(s));
      assert.equal(s.removed, 72);
    }
  }
});

test('remove refuses blocked or unmatched tiles', () => {
  const s = { tiles: [T(0, 0, 0, 0, 'd1'), T(1, 2, 0, 0, 'd1'), T(2, 4, 0, 0, 'd2'), T(3, 10, 0, 0, 'd1')], removed: 0 };
  assert.equal(remove(s, 0, 1), null, 'tile 1 is blocked on both sides');
  assert.equal(remove(s, 0, 2), null, 'different kinds');
  const n = remove(s, 0, 3);
  assert.ok(n);
  assert.equal(tilesLeft(n), 2);
  assert.equal(s.tiles[0].gone, false, 'old state untouched');
});

test('open pairs lists every matching pair of free tiles', () => {
  const s = [T(0, 0, 0, 0, 'f1'), T(1, 10, 0, 0, 'f3'), T(2, 20, 0, 0, 's1'), T(3, 30, 0, 0, 'd1')];
  const pairs = openPairs(s);
  assert.equal(pairs.length, 1);
  assert.deepEqual(pairs[0].map(t => t.id), [0, 1]);
});

test('reshuffle keeps the same tiles on the same places and leaves something to play', () => {
  let s = deal(42);
  const { order } = dealWithOrder(42);
  for (const [a, b] of order.slice(0, 30)) s = remove(s, a, b);
  const r = reshuffle(s);
  const kinds = st => st.tiles.filter(t => !t.gone).map(t => t.kind).sort();
  assert.deepEqual(kinds(r), kinds(s));
  assert.deepEqual(r.tiles.map(t => t.gone), s.tiles.map(t => t.gone));
  assert.ok(openPairs(r.tiles).length > 0);
  assert.equal(r.shuffles, 1);
});
