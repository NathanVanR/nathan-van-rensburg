import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, maxImpostors, CATEGORIES, RANDOM_MIX } from './game.js';

const names = ['A', 'B', 'C', 'D', 'E'];

test('maxImpostors keeps a crew majority', () => {
  assert.equal(maxImpostors(3), 1);
  assert.equal(maxImpostors(5), 2);
  assert.equal(maxImpostors(12), 5);
});

test('newGame deals the requested number of impostors from the players', () => {
  for (let i = 0; i < 50; i++) {
    const g = newGame({ names, imps: 2, cat: RANDOM_MIX, hint: false });
    assert.equal(g.impostors.length, 2);
    assert.equal(new Set(g.impostors).size, 2);
    g.impostors.forEach(n => assert.ok(names.includes(n)));
    assert.deepEqual([...g.order].sort(), [...names].sort());
    assert.ok(names.includes(g.first));
    assert.ok(CATEGORIES[g.catName].includes(g.word));
  }
});

test('newGame clamps impostors and honours a chosen category', () => {
  const g = newGame({ names: ['A', 'B', 'C'], imps: 3, cat: 'Food', hint: true });
  assert.equal(g.impostors.length, 1);
  assert.equal(g.catName, 'Food');
});
