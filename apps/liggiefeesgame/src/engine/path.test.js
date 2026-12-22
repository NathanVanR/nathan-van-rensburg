import test from 'node:test';
import assert from 'node:assert/strict';
import { w, BUILDINGS } from './map.js';
import { blockedBy, pathLength, pointAt, GATE_OUTSIDE, GATE_INSIDE } from './path.js';
import { newGame, serialize, deserialize } from './game.js';

test('length and position follow the line round a corner', () => {
  const p = [[0, 0], [10, 0], [10, 10]];
  assert.equal(pathLength(p), 20);
  assert.deepEqual(pointAt(p, 5), [5, 0]);
  assert.deepEqual(pointAt(p, 15), [10, 5]);
  assert.deepEqual(pointAt(p, -3), [0, 0]);
  assert.deepEqual(pointAt(p, 99), [10, 10]);
});

test('the lawn can be walked; buildings and the outside cannot', () => {
  assert.equal(blockedBy(w(400, 560), w(460, 560)), '');
  const church = BUILDINGS[0].poly, mid = [0, 1].map((k) => church.reduce((s, p) => s + p[k], 0) / church.length);
  assert.match(blockedBy(w(400, 560), mid), /Church/);
  assert.equal(blockedBy(w(400, 560), [-900, -900]) !== '', true);
});

test('a drawn path is saved with the layout', () => {
  const g = { ...newGame(), path: [[1, 2], [3, 4]] };
  assert.deepEqual(deserialize(serialize(g)).path, g.path);
});

test('a line can start outside the gate and come in under the sign, but not stray far outside', () => {
  assert.equal(blockedBy(GATE_OUTSIDE, GATE_OUTSIDE), '');
  assert.equal(blockedBy(GATE_OUTSIDE, GATE_INSIDE), '');
  assert.notEqual(blockedBy(GATE_INSIDE, [GATE_OUTSIDE[0], GATE_OUTSIDE[1] + 30]), '');
});
