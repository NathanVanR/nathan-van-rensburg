import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, advance } from './tutorial.js';

const idle = { placing: false, items: 0, drawing: false, points: 0, walking: false };

test('the tutorial moves on only when the player does each thing', () => {
  const moves = [{}, { placing: true }, { items: 1 }, { items: 1, drawing: true }, { items: 1, drawing: true, points: 2 }, { items: 1, points: 2, walking: true }];
  let step = 0;
  moves.forEach((m, i) => { step = advance(step, { ...idle, ...m }, 0); assert.equal(step, i); });
  assert.equal(step, STEPS.length - 1);
});

test('it never goes backwards', () => {
  assert.equal(advance(3, idle, 0), 3);
});

test('replaying over a built layout still asks for something new', () => {
  assert.equal(advance(0, { ...idle, items: 5 }, 5), 0);
});
