import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easterSunday, seasonOn } from './season.js';

const on = (y, m, d) => seasonOn(new Date(y, m - 1, d, 15, 30));

test('Easter Sunday falls on the right day', () => {
  for (const [y, m, d] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2038, 4, 25]]) {
    assert.deepEqual(easterSunday(y), new Date(y, m - 1, d));
  }
});

test('Easter runs from a week before Good Friday to Easter Monday', () => {
  assert.equal(on(2027, 3, 18), 'gewoon');
  assert.equal(on(2027, 3, 19), 'paasfees');
  assert.equal(on(2027, 3, 29), 'paasfees');
  assert.equal(on(2027, 3, 30), 'gewoon');
});

test('Christmas is all of December', () => {
  assert.equal(on(2026, 11, 30), 'gewoon');
  assert.equal(on(2026, 12, 1), 'kersfees');
  assert.equal(on(2026, 12, 31), 'kersfees');
  assert.equal(on(2027, 1, 1), 'gewoon');
});

test('Heritage Day starts a week early', () => {
  assert.equal(on(2027, 9, 16), 'gewoon');
  assert.equal(on(2027, 9, 17), 'erfenis');
  assert.equal(on(2027, 9, 24), 'erfenis');
  assert.equal(on(2027, 9, 25), 'gewoon');
});
