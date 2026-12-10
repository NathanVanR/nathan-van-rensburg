import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deal, move, drawStock, destinations, fitsTab, fitsFound, pick, isWon, canAutoFinish, autoStep, isStuck, dailySeed } from './engine.js';

const C = (r, s, up = true) => ({ id: s * 13 + r - 1, s, r, up });
const empty = (over = {}) => ({ stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []], draw: 1, moves: 0, seed: 1, ...over });

test('a deal has 28 tableau cards, 24 in the stock, and only the column tops face up', () => {
  const s = deal(42);
  assert.deepEqual(s.tab.map(p => p.length), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(s.stock.length, 24);
  for (const p of s.tab) p.forEach((c, i) => assert.equal(c.up, i === p.length - 1));
  const ids = new Set([...s.stock, ...s.tab.flat()].map(c => c.id));
  assert.equal(ids.size, 52);
});

test('the same seed deals the same game, another seed does not', () => {
  assert.deepEqual(deal(7), deal(7));
  assert.notDeepEqual(deal(7).stock, deal(8).stock);
});

test('daily seed is the calendar date', () => {
  assert.equal(dailySeed(new Date(2026, 11, 10)), 20261210);
});

test('tableau takes alternating colours one lower, and only kings on empty columns', () => {
  assert.ok(fitsTab(C(6, 1), [C(7, 0)]));      // red 6 on black 7
  assert.ok(!fitsTab(C(6, 3), [C(7, 0)]));     // black on black
  assert.ok(!fitsTab(C(5, 1), [C(7, 0)]));     // gap in rank
  assert.ok(!fitsTab(C(6, 1), [C(7, 0, false)])); // face down
  assert.ok(fitsTab(C(13, 2), []));
  assert.ok(!fitsTab(C(12, 2), []));
});

test('foundations build up by suit from the ace', () => {
  assert.ok(fitsFound(C(1, 2), []));
  assert.ok(!fitsFound(C(2, 2), []));
  assert.ok(fitsFound(C(2, 2), [C(1, 2)]));
  assert.ok(!fitsFound(C(2, 1), [C(1, 2)]));
});

test('only a proper face-up run can be picked up', () => {
  const s = empty({ tab: [[C(9, 0, false), C(8, 1), C(7, 0), C(6, 2)], [], [], [], [], [], []] });
  assert.equal(pick(s, { from: 'tab', col: 0, idx: 1 }).length, 3);
  assert.equal(pick(s, { from: 'tab', col: 0, idx: 0 }), null);
  const broken = empty({ tab: [[C(8, 1), C(7, 1)], [], [], [], [], [], []] });
  assert.equal(pick(broken, { from: 'tab', col: 0, idx: 0 }), null);
});

test('moving a run turns over the card left behind and counts a move', () => {
  const s = empty({ tab: [[C(4, 0, false), C(8, 1)], [C(9, 3)], [], [], [], [], []] });
  const n = move(s, { from: 'tab', col: 0, idx: 1 }, { to: 'tab', col: 1 });
  assert.equal(n.tab[1].length, 2);
  assert.equal(n.tab[0][0].up, true);
  assert.equal(n.moves, 1);
  assert.equal(s.tab[0][0].up, false, 'the old state is untouched');
});

test('illegal moves return null', () => {
  const s = empty({ tab: [[C(8, 1)], [C(9, 1)], [], [], [], [], []] });
  assert.equal(move(s, { from: 'tab', col: 0, idx: 0 }, { to: 'tab', col: 1 }), null);
  assert.equal(move(s, { from: 'tab', col: 0, idx: 0 }, { to: 'found', pile: 0 }), null);
  assert.equal(move(s, { from: 'waste' }, { to: 'tab', col: 2 }), null);
});

test('drawing turns over one or three cards and the empty stock recycles the waste in order', () => {
  const stock = [C(1, 0, false), C(2, 0, false), C(3, 0, false), C(4, 0, false)];
  const one = drawStock(empty({ stock }));
  assert.deepEqual(one.waste.map(c => c.r), [4]);
  const three = drawStock(empty({ stock, draw: 3 }));
  assert.deepEqual(three.waste.map(c => c.r), [4, 3, 2]);
  assert.ok(three.waste.every(c => c.up));
  let s = empty({ stock, draw: 3 });
  s = drawStock(drawStock(s));
  assert.equal(s.stock.length, 0);
  s = drawStock(s);
  assert.deepEqual(s.stock.map(c => c.r), stock.map(c => c.r));
  assert.ok(s.stock.every(c => !c.up));
  assert.equal(drawStock(empty()), null);
});

test('destinations put foundations first, then filled columns, then empty ones', () => {
  const s = empty({ waste: [C(1, 1)] });
  assert.deepEqual(destinations(s, { from: 'waste' })[0], { to: 'found', pile: 0 });
  const t = empty({ waste: [C(13, 1)], tab: [[], [C(5, 0)], [], [], [], [], []] });
  assert.deepEqual(destinations(t, { from: 'waste' }).map(d => d.col), [0, 2, 3, 4, 5, 6]);
  const q = empty({ waste: [C(12, 1)], tab: [[], [C(13, 0)], [], [], [], [], []] });
  assert.deepEqual(destinations(q, { from: 'waste' })[0], { to: 'tab', col: 1 });
});

test('a king heading its column is not offered another empty column', () => {
  const s = empty({ tab: [[C(13, 0)], [], [], [], [], [], []] });
  assert.deepEqual(destinations(s, { from: 'tab', col: 0, idx: 0 }), []);
});

test('auto finish plays the lowest cards home until the game is won', () => {
  const tab = [[], [], [], [], [], [], []];
  for (let s = 0; s < 4; s++) for (let r = 13; r >= 1; r--) tab[s].push(C(r, s));
  let st = empty({ tab });
  assert.ok(canAutoFinish(st));
  let guard = 0;
  while (!isWon(st) && guard++ < 60) st = autoStep(st);
  assert.ok(isWon(st));
  assert.equal(st.moves, 52);
  assert.ok(!canAutoFinish(st));
});

test('stuck when nothing can move, not stuck when the waste has a playable card', () => {
  const tab = [[C(5, 0, false), C(2, 0)], [C(9, 1, false), C(2, 3)], [], [], [], [], []];
  const filled = { tab: tab.map((p, i) => (p.length ? p : [C(13, i % 4 === 0 ? 1 : 2, false), C(4, 1)])) };
  assert.ok(isStuck(empty(filled)));
  assert.ok(!isStuck(empty({ ...filled, waste: [C(1, 2)] })));
});

test('a random game can be played to the end by always taking the first legal move', () => {
  // Smoke test that the engine never produces an inconsistent state: 52 unique cards throughout.
  let s = deal(123);
  for (let step = 0; step < 400; step++) {
    let next = null;
    for (let col = 0; col < 7 && !next; col++) {
      const pile = s.tab[col];
      for (let idx = 0; idx < pile.length && !next; idx++) {
        const d = destinations(s, { from: 'tab', col, idx }).find(x => x.to === 'found');
        if (d) next = move(s, { from: 'tab', col, idx }, d);
      }
    }
    if (!next) { const d = destinations(s, { from: 'waste' })[0]; if (d) next = move(s, { from: 'waste' }, d); }
    if (!next) next = drawStock(s);
    if (!next) break;
    s = next;
    const all = [...s.stock, ...s.waste, ...s.found.flat(), ...s.tab.flat()];
    assert.equal(new Set(all.map(c => c.id)).size, 52);
  }
});
